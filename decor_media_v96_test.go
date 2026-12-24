package main

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"io"
	"math/rand"
	"strings"
	"testing"
)

func TestDecorMediaRoundTrip(t *testing.T) {
	rawBytes := make([]byte, 12<<20)
	rand.New(rand.NewSource(42)).Read(rawBytes)
	src := "data:image/png;base64," + base64.StdEncoding.EncodeToString(rawBytes)
	small := "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString([]byte("test"))
	p := map[string]any{"version": 1, "name": "test", "samples": []any{}, "settings": map[string]any{}, "photos": []any{map[string]any{"id": "p1", "v91Decor": map[string]any{"gloss": map[string]any{"referenceId": "p2", "result": map[string]any{"grade": 0, "value": 0.0}, "v96Evidence": map[string]any{"test": map[string]any{"p1": []any{map[string]any{"source": src, "data": small, "thumb": small, "rotation": 90, "id": "e1"}}}}}, "chalking": map[string]any{"chalkRows": map[string]any{"cloth": []any{map[string]any{"test": map[string]any{"data": small, "source": small}}}}}}}}}
	raw, _ := json.Marshal(p)
	packed, e := packProject(raw)
	if e != nil {
		t.Fatal(e)
	}
	z, e := zip.NewReader(bytes.NewReader(packed), int64(len(packed)))
	if e != nil {
		t.Fatal(e)
	}
	count := 0
	var meta []byte
	for _, f := range z.File {
		if strings.HasPrefix(f.Name, "decor/") {
			count++
		}
		if f.Name == "project.json" {
			r, _ := f.Open()
			meta, _ = io.ReadAll(r)
			r.Close()
		}
	}
	if count != 5 || len(meta) > 4096 || !bytes.Contains(meta, []byte(`"version": 2`)) {
		t.Fatalf("archive: %d entries, %d metadata bytes", count, len(meta))
	}
	got, e := unpackProject(packed)
	if e != nil {
		t.Fatal(e)
	}
	var a, b any
	json.Unmarshal(raw, &a)
	json.Unmarshal(got, &b)
	a1, _ := json.Marshal(a)
	b1, _ := json.Marshal(b)
	if !bytes.Equal(a1, b1) {
		t.Fatal("record roundtrip differs")
	}
	// legacy archive with large inline media is recoverable; no arbitrary metadata truncation.
	var old bytes.Buffer
	zw := zip.NewWriter(&old)
	w, _ := zw.Create("project.json")
	w.Write(raw)
	zw.Close()
	legacy, e := unpackProject(old.Bytes())
	if e != nil {
		t.Fatal(e)
	}
	var v any
	json.Unmarshal(legacy, &v)
	l, _ := json.Marshal(v)
	if !bytes.Equal(a1, l) {
		t.Fatal("legacy differs")
	}
	// A missing media entry must cause a read error, not silent data loss.
	var broken bytes.Buffer
	zw = zip.NewWriter(&broken)
	w, _ = zw.Create("project.json")
	w.Write(meta)
	zw.Close()
	if _, e = unpackProject(broken.Bytes()); e == nil {
		t.Fatal("missing media accepted")
	}
}
