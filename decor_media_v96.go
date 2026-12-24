package main

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"regexp"
	"sort"
	"strings"
)

// v96: Only decorative media are externalized. Runtime records and stable IDs are
// unchanged. Archive version 2 explicitly prevents an old reader from silently
// discarding new media paths. Legacy version 1 (inline media) remains readable.
var decorHeader = regexp.MustCompile(`^data:image/[a-zA-Z0-9.+-]+;base64$`)
var decorPath = regexp.MustCompile(`^decor/[0-9]{6,9}\.bin$`)

func decorJSON(raw json.RawMessage) (any, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var v any
	err := dec.Decode(&v)
	return v, err
}

func walkDecor(v any, change func(string, any) (any, error)) error {
	switch x := v.(type) {
	case map[string]any:
		keys := make([]string, 0, len(x))
		for k := range x {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			a := x[k]
			if k == "source" || k == "data" || k == "thumb" {
				b, err := change(k, a)
				if err != nil {
					return err
				}
				x[k] = b
				continue
			}
			if err := walkDecor(a, change); err != nil {
				return err
			}
		}
	case []any:
		for _, a := range x {
			if err := walkDecor(a, change); err != nil {
				return err
			}
		}
	}
	return nil
}

func packDecor(raw json.RawMessage, zw *zip.Writer, seq *int) (json.RawMessage, error) {
	if len(raw) == 0 {
		return raw, nil
	}
	v, err := decorJSON(raw)
	if err != nil {
		return nil, err
	}
	err = walkDecor(v, func(_ string, a any) (any, error) {
		s, ok := a.(string)
		if !ok || !strings.HasPrefix(s, "data:image/") {
			return a, nil
		}
		head, body, ok := strings.Cut(s, ",")
		if !ok || !decorHeader.MatchString(head) {
			return nil, errors.New("неподдерживаемый формат фотографии декоративной оценки")
		}
		data, e := base64.StdEncoding.DecodeString(body)
		if e != nil {
			return nil, e
		}
		if len(data) > 75<<20 {
			return nil, errors.New("фотография декоративной оценки слишком велика")
		}
		*seq++
		name := fmt.Sprintf("decor/%06d.bin", *seq)
		w, e := zw.Create(name)
		if e != nil {
			return nil, e
		}
		if _, e = w.Write(data); e != nil {
			return nil, e
		}
		return map[string]any{"v96MediaPath": name, "header": head}, nil
	})
	if err != nil {
		return nil, err
	}
	return json.Marshal(v)
}
func unpackDecor(raw json.RawMessage, files map[string]*zip.File) (json.RawMessage, error) {
	if len(raw) == 0 {
		return raw, nil
	}
	v, err := decorJSON(raw)
	if err != nil {
		return nil, err
	}
	err = walkDecor(v, func(_ string, a any) (any, error) {
		m, ok := a.(map[string]any)
		if !ok {
			return a, nil
		}
		name, has := m["v96MediaPath"]
		if !has {
			return a, nil
		}
		s, ok := name.(string)
		head, h := m["header"].(string)
		if !ok || !h || !decorPath.MatchString(s) || !decorHeader.MatchString(head) {
			return nil, errors.New("неверная ссылка на фотографию декоративной оценки")
		}
		f := files[s]
		if f == nil {
			return nil, fmt.Errorf("отсутствует фотография декоративной оценки: %s", s)
		}
		if f.UncompressedSize64 > 75<<20 {
			return nil, errors.New("фотография декоративной оценки слишком велика")
		}
		r, e := f.Open()
		if e != nil {
			return nil, e
		}
		data, e := io.ReadAll(io.LimitReader(r, (75<<20)+1))
		r.Close()
		if e != nil {
			return nil, e
		}
		if len(data) > 75<<20 {
			return nil, errors.New("фотография декоративной оценки слишком велика")
		}
		return head + "," + base64.StdEncoding.EncodeToString(data), nil
	})
	if err != nil {
		return nil, err
	}
	return json.Marshal(v)
}
