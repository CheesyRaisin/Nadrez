package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

//go:embed web/index.html web/runtime.crosscut.js web/runtime.crosscut.css web/favicon.png
//go:embed web/ref/cc-grid-0.svg web/ref/cc-grid-1.svg web/ref/cc-grid-2.svg web/ref/cc-grid-3.svg web/ref/cc-grid-4.svg
//go:embed web/ref/cc-x-0.svg web/ref/cc-x-1.svg web/ref/cc-x-2.svg web/ref/cc-x-3.svg web/ref/cc-x-4.svg web/ref/cc-x-5.svg
var site embed.FS

const maxProjectBytes = 500 << 20

type project struct {
	Version  int               `json:"version"`
	Name     string            `json:"name"`
	Samples  []json.RawMessage `json:"samples"`
	Photos   []json.RawMessage `json:"photos"`
	Settings json.RawMessage   `json:"settings,omitempty"`
}

func decodeDataURL(in string) ([]byte, string, error) {
	i := strings.Index(in, ",")
	if i < 0 {
		return nil, "", errors.New("отсутствует содержимое фотографии")
	}
	head := in[:i]
	if !strings.HasPrefix(head, "data:image/") || !strings.Contains(head, ";base64") {
		return nil, "", errors.New("некорректный формат изображения")
	}
	mime := strings.Split(strings.TrimPrefix(head, "data:"), ";")[0]
	if mime != "image/jpeg" && mime != "image/png" && mime != "image/webp" {
		return nil, "", errors.New("неподдерживаемый тип изображения")
	}
	b, e := base64.StdEncoding.DecodeString(in[i+1:])
	if len(b) > 75<<20 {
		return nil, "", errors.New("снимок слишком большой")
	}
	return b, mime, e
}
func imageExtension(mime string) string {
	if mime == "image/png" {
		return ".png"
	}
	if mime == "image/webp" {
		return ".webp"
	}
	return ".jpg"
}
func packProject(raw []byte) ([]byte, error) {
	var p project
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	if p.Version <= 0 {
		return nil, errors.New("отсутствует версия проекта")
	}
	if len(p.Photos) > 500 {
		return nil, errors.New("слишком много фотографий")
	}
	var b bytes.Buffer
	zw := zip.NewWriter(&b)
	photos := make([]json.RawMessage, 0, len(p.Photos))
	decorSeq := 0
	for i, v := range p.Photos {
		var m map[string]json.RawMessage
		if err := json.Unmarshal(v, &m); err != nil {
			return nil, err
		}
		var dataURL string
		_ = json.Unmarshal(m["data"], &dataURL)
		if dataURL != "" {
			photo, mime, err := decodeDataURL(dataURL)
			if err != nil {
				return nil, fmt.Errorf("фото %d: %w", i+1, err)
			}
			filename := fmt.Sprintf("photos/%04d%s", i+1, imageExtension(mime))
			w, e := zw.Create(filename)
			if e != nil {
				return nil, e
			}
			if _, e = w.Write(photo); e != nil {
				return nil, e
			}
			path, _ := json.Marshal(filename)
			m["archivePath"] = path
			delete(m, "data")
		}
		// Preserve the original raster used for lossless counter-rotation.
		// Store it as a separate ZIP entry instead of inflating project.json.
		var orient map[string]json.RawMessage
		if len(m["v15Orientation"]) > 0 && json.Unmarshal(m["v15Orientation"], &orient) == nil {
			var base string
			_ = json.Unmarshal(orient["data"], &base)
			if base != "" {
				original, mime, err := decodeDataURL(base)
				if err != nil {
					return nil, fmt.Errorf("основа поворота фото %d: %w", i+1, err)
				}
				name := fmt.Sprintf("orientation/%04d%s", i+1, imageExtension(mime))
				ow, err := zw.Create(name)
				if err != nil {
					return nil, err
				}
				if _, err = ow.Write(original); err != nil {
					return nil, err
				}
				orient["archivePath"], _ = json.Marshal(name)
				delete(orient, "data")
				m["v15Orientation"], _ = json.Marshal(orient)
			}
		}
		if rawDecor, ok := m["v91Decor"]; ok {
			packed, err := packDecor(rawDecor, zw, &decorSeq)
			if err != nil {
				return nil, fmt.Errorf("декоративные фотографии %d: %w", i+1, err)
			}
			m["v91Decor"] = packed
		}
		pv, _ := json.Marshal(m)
		photos = append(photos, pv)
	}
	p.Photos = photos
	if decorSeq > 0 {
		p.Version = 2
	}
	w, e := zw.Create("project.json")
	if e != nil {
		return nil, e
	}
	meta, _ := json.MarshalIndent(p, "", "  ")
	if len(meta) > maxProjectBytes {
		return nil, errors.New("описание проекта превышает допустимый размер")
	}
	if _, e = w.Write(meta); e != nil {
		return nil, e
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return b.Bytes(), nil
}
func unpackProject(b []byte) ([]byte, error) {
	zr, e := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if e != nil {
		return nil, e
	}
	var pf *zip.File
	files := map[string]*zip.File{}
	var expanded uint64
	for _, f := range zr.File {
		if f.UncompressedSize64 > uint64(maxProjectBytes)-expanded {
			return nil, errors.New("содержимое проекта превышает допустимый размер")
		}
		expanded += f.UncompressedSize64
		if _, exists := files[f.Name]; exists {
			return nil, errors.New("повторяющиеся записи в архиве")
		}
		files[f.Name] = f
		if f.Name == "project.json" {
			pf = f
		}
	}
	if pf == nil {
		return nil, errors.New("в архиве нет project.json")
	}
	rd, e := pf.Open()
	if e != nil {
		return nil, e
	}
	pb, e := io.ReadAll(io.LimitReader(rd, maxProjectBytes+1))
	rd.Close()
	if e != nil {
		return nil, e
	}
	var p project
	if e = json.Unmarshal(pb, &p); e != nil {
		return nil, e
	}
	if p.Version != 1 && p.Version != 2 {
		return nil, fmt.Errorf("версия проекта %d не поддерживается", p.Version)
	}
	for i, raw := range p.Photos {
		var m map[string]json.RawMessage
		if e = json.Unmarshal(raw, &m); e != nil {
			return nil, e
		}
		var filename string
		_ = json.Unmarshal(m["archivePath"], &filename)
		if filename != "" {
			if !strings.HasPrefix(filename, "photos/") || strings.Contains(filename, "..") {
				return nil, errors.New("неверный путь фотографии")
			}
			f := files[filename]
			if f == nil {
				return nil, fmt.Errorf("не найдена фотография: %s", filename)
			}
			if f.UncompressedSize64 > 75<<20 {
				return nil, errors.New("снимок слишком большой")
			}
			r, err := f.Open()
			if err != nil {
				return nil, err
			}
			img, err := io.ReadAll(io.LimitReader(r, 75<<20))
			r.Close()
			if err != nil {
				return nil, err
			}
			mime := "image/jpeg"
			if strings.HasSuffix(filename, ".png") {
				mime = "image/png"
			} else if strings.HasSuffix(filename, ".webp") {
				mime = "image/webp"
			}
			url, _ := json.Marshal("data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(img))
			m["data"] = url
		}
		delete(m, "archivePath")
		var orient map[string]json.RawMessage
		if len(m["v15Orientation"]) > 0 && json.Unmarshal(m["v15Orientation"], &orient) == nil {
			var name string
			_ = json.Unmarshal(orient["archivePath"], &name)
			if name != "" {
				if !strings.HasPrefix(name, "orientation/") || strings.Contains(name, "..") {
					return nil, errors.New("неверный путь основы поворота")
				}
				f := files[name]
				if f == nil {
					return nil, fmt.Errorf("отсутствует основа поворота: %s", name)
				}
				if f.UncompressedSize64 > 75<<20 {
					return nil, errors.New("основа поворота слишком велика")
				}
				r, err := f.Open()
				if err != nil {
					return nil, err
				}
				img, err := io.ReadAll(io.LimitReader(r, 75<<20))
				r.Close()
				if err != nil {
					return nil, err
				}
				mime := "image/jpeg"
				if strings.HasSuffix(name, ".png") {
					mime = "image/png"
				} else if strings.HasSuffix(name, ".webp") {
					mime = "image/webp"
				}
				orient["data"], _ = json.Marshal("data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(img))
				delete(orient, "archivePath")
				m["v15Orientation"], _ = json.Marshal(orient)
			}
		}
		if rawDecor, ok := m["v91Decor"]; ok {
			unpacked, err := unpackDecor(rawDecor, files)
			if err != nil {
				return nil, fmt.Errorf("декоративные фотографии %d: %w", i+1, err)
			}
			m["v91Decor"] = unpacked
		}
		np, _ := json.Marshal(m)
		p.Photos[i] = np
	}
	p.Version = 1 // runtime schema is unchanged
	return json.Marshal(p)
}

type exportPhoto struct {
	Name string `json:"name"`
	Data string `json:"data"`
}
type exportPhotosInput struct {
	Files []exportPhoto `json:"files"`
}

// Export generated JPEGs as one ZIP without writing transient files to disk.
// File names are display labels, never used as filesystem paths on the server.
func packPhotos(raw []byte) ([]byte, error) {
	var in exportPhotosInput
	if err := json.Unmarshal(raw, &in); err != nil {
		return nil, err
	}
	if len(in.Files) == 0 || len(in.Files) > 500 {
		return nil, errors.New("допустимо от 1 до 500 фотографий")
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	used := make(map[string]int)
	for i, item := range in.Files {
		data, mime, err := decodeDataURL(item.Data)
		if err != nil {
			return nil, fmt.Errorf("фотография %d: %w", i+1, err)
		}
		if mime != "image/jpeg" {
			return nil, errors.New("экспорт поддерживает JPEG")
		}
		name := strings.TrimSpace(item.Name)
		name = strings.ReplaceAll(name, "/", "_")
		name = strings.ReplaceAll(name, "\\", "_")
		name = strings.ReplaceAll(name, "..", "_")
		if name == "" || strings.HasPrefix(name, ".") {
			name = fmt.Sprintf("Фотография_%d.jpg", i+1)
		}
		if !strings.HasSuffix(strings.ToLower(name), ".jpg") {
			name += ".jpg"
		}
		if len(name) > 220 {
			name = fmt.Sprintf("Фотография_%d.jpg", i+1)
		}
		used[name]++
		if used[name] > 1 {
			name = strings.TrimSuffix(name, ".jpg") + fmt.Sprintf("_%d.jpg", used[name])
		}
		w, err := zw.Create(name)
		if err != nil {
			return nil, err
		}
		if _, err = w.Write(data); err != nil {
			return nil, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func server() http.Handler {
	mux := http.NewServeMux()
	for _, route := range []struct{ url, file, contentType string }{
		{"/", "web/index.html", "text/html; charset=utf-8"},
		{"/runtime.crosscut.js", "web/runtime.crosscut.js", "text/javascript; charset=utf-8"},
		{"/runtime.crosscut.css", "web/runtime.crosscut.css", "text/css; charset=utf-8"},
		{"/favicon.png", "web/favicon.png", "image/png"},
	} {
		spec := route
		mux.HandleFunc(spec.url, func(w http.ResponseWriter, r *http.Request) {
			if spec.url == "/" && r.URL.Path != "/" {
				http.NotFound(w, r)
				return
			}
			b, e := site.ReadFile(spec.file)
			if e != nil {
				http.Error(w, e.Error(), 500)
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Type", spec.contentType)
			w.Write(b)
		})
	}
	mux.HandleFunc("/ref/", func(w http.ResponseWriter, r *http.Request) {
		name := strings.TrimPrefix(r.URL.Path, "/ref/")
		if strings.Contains(name, "/") || !strings.HasSuffix(name, ".svg") {
			http.NotFound(w, r)
			return
		}
		b, err := site.ReadFile("web/ref/" + name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "image/svg+xml; charset=utf-8")
		w.Header().Set("Cache-Control", "private, max-age=86400")
		_, _ = w.Write(b)
	})
	mux.HandleFunc("/api/photos/export", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" {
			http.Error(w, "method not allowed", 405)
			return
		}
		data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxProjectBytes))
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		archive, err := packPhotos(data)
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		w.Header().Set("Content-Type", "application/zip")
		w.Header().Set("Content-Disposition", `attachment; filename="photos.zip"`)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(archive)
	})
	mux.HandleFunc("/api/project/save", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" {
			http.Error(w, "method not allowed", 405)
			return
		}
		data, e := io.ReadAll(http.MaxBytesReader(w, r.Body, maxProjectBytes))
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		if e := validateCrossCut(data); e != nil {
			http.Error(w, e.Error(), http.StatusBadRequest)
			return
		}
		b, e := packProject(data)
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		w.Header().Set("Content-Type", "application/zip")
		w.Header().Set("Content-Disposition", `attachment; filename="crosscut.ccproj"`)
		w.Write(b)
	})
	mux.HandleFunc("/api/project/open", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" {
			http.Error(w, "method not allowed", 405)
			return
		}
		data, e := io.ReadAll(http.MaxBytesReader(w, r.Body, maxProjectBytes))
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		b, e := unpackProject(data)
		if e == nil {
			e = validateCrossCut(b)
		}
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(b)
	})
	return mux
}
func openBrowser(u string) {
	switch runtime.GOOS {
	case "windows":
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start()
	case "darwin":
		_ = exec.Command("open", u).Start()
	default:
		_ = exec.Command("xdg-open", u).Start()
	}
}
func main() {
	if os.Getenv("CROSSCUT_TEST_NO_FILE_ASSOCIATIONS") != "1" {
		registerFileIcons()
	}
	log.SetOutput(io.Discard)
	var entropy [8]byte
	_, _ = rand.Read(entropy[:])
	_ = entropy
	ln, e := net.Listen("tcp", "127.0.0.1:0")
	if e != nil {
		return
	}
	life := newLifecycle(time.Now(), sessionGrace, startupGrace, sessionPulse)
	srv := &http.Server{Handler: life.handler(server()), ReadHeaderTimeout: 12 * time.Second}
	go srv.Serve(ln)
	time.Sleep(150 * time.Millisecond)
	openBrowser("http://" + ln.Addr().String() + "/")
	// No idle timeout while a browser stream or an HTTP operation is alive.
	if life.wait(context.Background(), time.Second) {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}
}
