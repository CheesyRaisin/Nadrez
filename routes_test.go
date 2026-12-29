package main

import (
	"bytes"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestCrossCutEmbeddedRoutes(t *testing.T) {
	h := server()
	for _, part := range []string{"index.html", "runtime.crosscut.js", "runtime.crosscut.css"} {
		url := "/" + part
		if part == "index.html" {
			url = "/"
		}
		req := httptest.NewRequest("GET", url, nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatalf("%s: %d", url, w.Code)
		}
		raw, e := os.ReadFile("web/" + part)
		if e != nil {
			t.Fatal(e)
		}
		if !bytes.Equal(raw, w.Body.Bytes()) {
			t.Fatalf("%s embedded resource differs", part)
		}
		if part == "index.html" && !strings.Contains(string(raw), "runtime.crosscut.js") {
			t.Fatal("wrong manifest")
		}
	}
}

func TestCrossCutReferenceSVGs(t *testing.T) {
	h := server()
	names := []string{
		"cc-grid-0.svg", "cc-grid-1.svg", "cc-grid-2.svg", "cc-grid-3.svg", "cc-grid-4.svg",
		"cc-x-0.svg", "cc-x-1.svg", "cc-x-2.svg", "cc-x-3.svg", "cc-x-4.svg", "cc-x-5.svg",
	}
	for _, name := range names {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/ref/"+name, nil))
		if w.Code != 200 || !strings.HasPrefix(w.Header().Get("Content-Type"), "image/svg+xml") {
			t.Fatalf("%s: status=%d type=%q", name, w.Code, w.Header().Get("Content-Type"))
		}
		raw, err := os.ReadFile("web/ref/" + name)
		if err != nil || !bytes.Equal(raw, w.Body.Bytes()) {
			t.Fatalf("%s: embedded bytes differ: %v", name, err)
		}
	}
	for _, name := range []string{"cc-grid-5.svg", "cc-grid-source.png", "rust_k1.png", "index.json", "other/cc-grid-0.svg"} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", "/ref/"+name, nil))
		if w.Code != 404 {
			t.Fatalf("unexpected old/unknown reference %s: %d", name, w.Code)
		}
	}
}
