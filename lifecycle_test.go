package main

import (
	"bufio"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestLifecycleLeaseAndGrace(t *testing.T) {
	now := time.Now()
	l := newLifecycle(now, time.Second, 5*time.Second, time.Millisecond)
	if l.retire(now.Add(2 * time.Second)) {
		t.Fatal("startup too short")
	}
	if !l.enter(true) || !l.enter(true) {
		t.Fatal("two clients")
	}
	if l.retire(now.Add(time.Hour)) {
		t.Fatal("active streams retired")
	}
	l.leave(true)
	if l.retire(now.Add(time.Hour)) {
		t.Fatal("second client not protected")
	}
	if !l.enter(false) {
		t.Fatal("active request")
	}
	l.leave(true)
	if l.retire(now.Add(time.Hour)) {
		t.Fatal("in-flight operation retired")
	}
	l.leave(false)
	if l.retire(time.Now()) {
		t.Fatal("no reconnect grace")
	}
	if !l.enter(true) {
		t.Fatal("reconnect")
	}
	if l.retire(now.Add(time.Hour)) {
		t.Fatal("reconnect not protected")
	}
	l.leave(true)
	if !l.retire(time.Now().Add(2 * time.Second)) {
		t.Fatal("did not retire")
	}
	if l.enter(true) {
		t.Fatal("accepted after retirement")
	}
}
func TestLifecycleHTTPDisconnect(t *testing.T) {
	l := newLifecycle(time.Now(), 50*time.Millisecond, time.Second, 10*time.Millisecond)
	s := httptest.NewServer(l.handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })))
	defer s.Close()
	r, e := http.Get(s.URL + "/events")
	if e != nil {
		t.Fatal(e)
	}
	defer r.Body.Close()
	scan := bufio.NewScanner(r.Body)
	for scan.Scan() {
		if scan.Text() == ": alive" {
			break
		}
	}
	if scan.Text() != ": alive" {
		t.Fatal("no pulse")
	}
	if l.retire(time.Now().Add(time.Hour)) {
		t.Fatal("active HTTP connection retired")
	}
	r.Body.Close()
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if l.retire(time.Now()) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("closed client did not retire")
}
func TestLifecycleNoBrowser(t *testing.T) {
	now := time.Now()
	l := newLifecycle(now, time.Second, 2*time.Second, time.Second)
	if l.retire(now.Add(time.Second)) || !l.retire(now.Add(3*time.Second)) {
		t.Fatal("startup grace")
	}
}

// Real HTTP requests and multiple connections: losing the last browser must
// not interrupt an already-running save/export. A new browser may reconnect.
func TestLifecycleMultipleHTTPClientsAndRequest(t *testing.T) {
	l := newLifecycle(time.Now(), 80*time.Millisecond, time.Second, 10*time.Millisecond)
	started := make(chan struct{})
	release := make(chan struct{})
	done := make(chan error, 1)
	s := httptest.NewServer(l.handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { close(started); <-release; w.Write([]byte("ok")) })))
	defer s.Close()
	a, e := http.Get(s.URL + "/events")
	if e != nil {
		t.Fatal(e)
	}
	defer a.Body.Close()
	b, e := http.Get(s.URL + "/events")
	if e != nil {
		t.Fatal(e)
	}
	defer b.Body.Close()
	a.Body.Close()
	time.Sleep(100 * time.Millisecond)
	if l.retire(time.Now()) {
		t.Fatal("second HTTP stream was not protected")
	}
	go func() {
		r, e := http.Get(s.URL + "/work")
		if e == nil {
			r.Body.Close()
		}
		done <- e
	}()
	<-started
	b.Body.Close()
	time.Sleep(100 * time.Millisecond)
	if l.retire(time.Now()) {
		close(release)
		t.Fatal("active work was not protected")
	}
	close(release)
	if e := <-done; e != nil {
		t.Fatal(e)
	}
	c, e := http.Get(s.URL + "/events")
	if e != nil {
		t.Fatal(e)
	}
	defer c.Body.Close()
	time.Sleep(100 * time.Millisecond)
	if l.retire(time.Now()) {
		t.Fatal("reconnected stream was not protected")
	}
	c.Body.Close()
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if l.retire(time.Now()) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("last connection did not retire")
}
