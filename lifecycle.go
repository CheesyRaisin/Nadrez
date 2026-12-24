package main

import (
	"context"
	"fmt"
	"net/http"
	"sync"
	"time"
)

// A lease is a live HTTP stream, not a timer in a possibly throttled tab.
// A request in progress also prevents retirement, including project I/O.
const sessionGrace = 90 * time.Second
const startupGrace = 5 * time.Minute
const sessionPulse = 10 * time.Second
const navigationGrace = 4 * time.Second

type lifecycle struct {
	mu                    sync.Mutex
	streams, requests     int
	seen                  bool
	clients               map[string]bool
	lastClient            string
	normalClose           bool
	idleSince             time.Time
	stopping              bool
	grace, startup, pulse time.Duration
}

func newLifecycle(now time.Time, grace, startup, pulse time.Duration) *lifecycle {
	return &lifecycle{idleSince: now, grace: grace, startup: startup, pulse: pulse, clients: make(map[string]bool)}
}
func (l *lifecycle) enter(stream bool) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.stopping {
		return false
	}
	if stream {
		l.streams++
		l.seen = true
	} else {
		l.requests++
	}
	return true
}
func (l *lifecycle) leave(stream bool) { l.leaveClient(stream, "") }

func (l *lifecycle) leaveClient(stream bool, client string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if stream {
		l.streams--
		if l.streams == 0 {
			l.lastClient = client
			l.normalClose = client != "" && l.clients[client]
		}
		delete(l.clients, client)
	} else {
		l.requests--
	}
	if l.streams == 0 && l.requests == 0 {
		l.idleSince = time.Now()
	}
}
func (l *lifecycle) retire(now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.stopping {
		return true
	}
	if l.streams != 0 || l.requests != 0 {
		return false
	}
	delay := l.startup
	if l.seen {
		delay = l.grace
		if l.normalClose && navigationGrace < delay {
			delay = navigationGrace
		}
	}
	if now.Sub(l.idleSince) < delay {
		return false
	}
	l.stopping = true
	return true
}
func (l *lifecycle) handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		client := r.URL.Query().Get("client")
		if len(client) > 80 {
			http.Error(w, "invalid client", http.StatusBadRequest)
			return
		}
		if r.URL.Path == "/events/closing" && r.Method == http.MethodPost {
			l.mu.Lock()
			if _, active := l.clients[client]; active && client != "" {
				l.clients[client] = true
			}
			if l.streams == 0 && client != "" && l.lastClient == client {
				l.normalClose = true
			}
			l.mu.Unlock()
			w.WriteHeader(http.StatusNoContent)
			return
		}
		stream := r.URL.Path == "/events" && r.Method == http.MethodGet
		if !l.enter(stream) {
			http.Error(w, "session closed", http.StatusServiceUnavailable)
			return
		}
		if stream && client != "" {
			l.mu.Lock()
			l.clients[client] = false
			l.mu.Unlock()
		}
		defer l.leaveClient(stream, client)
		if !stream {
			next.ServeHTTP(w, r)
			return
		}
		f, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, "stream unavailable", 500)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Accel-Buffering", "no")
		if _, err := fmt.Fprint(w, "retry: 2000\n: connected\n\n"); err != nil {
			return
		}
		f.Flush()
		ticker := time.NewTicker(l.pulse)
		defer ticker.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case <-ticker.C:
				// Bound a stalled network write without imposing a lifetime on the stream.
				rc := http.NewResponseController(w)
				_ = rc.SetWriteDeadline(time.Now().Add(l.pulse))
				if _, err := fmt.Fprint(w, ": alive\n\n"); err != nil {
					return
				}
				if err := rc.Flush(); err != nil {
					return
				}
				_ = rc.SetWriteDeadline(time.Time{})
			}
		}
	})
}
func (l *lifecycle) wait(ctx context.Context, tick time.Duration) bool {
	t := time.NewTicker(tick)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return false
		case now := <-t.C:
			if l.retire(now) {
				return true
			}
		}
	}
}
