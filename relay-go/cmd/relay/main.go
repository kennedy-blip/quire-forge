// Command relay is the QUIRE-FORGE sync relay. It accepts already-encrypted,
// already-signed envelopes from the app and stores them without touching the
// payload. It never sees a passphrase, a bearer token beyond the same-origin
// client, or plaintext content.
package main

import (
	"context"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"quire-forge/relay-go/internal/server"
	"quire-forge/relay-go/internal/store"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8787", "listen address (host:port)")
	dataDir := flag.String("data", "./relay-data", "directory for the JSON store (must be writable)")
	token := flag.String("token", "", "bearer token required on mutating requests (min 32 chars; empty disables auth for loopback development)")
	flag.Parse()

	if *token != "" && len(*token) < 32 {
		log.Fatal("relay: --token must be at least 32 characters (or empty for loopback dev)")
	}

	st, err := store.Open(*dataDir)
	if err != nil {
		log.Fatalf("relay: open store: %v", err)
	}

	srv := server.New(st, *token)
	httpServer := &http.Server{
		Addr:              *addr,
		Handler:           srv,
		ReadHeaderTimeout: 5 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		log.Printf("relay: listening on %s (data: %s)", *addr, *dataDir)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			errCh <- err
			return
		}
		errCh <- nil
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	select {
	case s := <-sig:
		log.Printf("relay: received %s, shutting down", s)
	case err := <-errCh:
		if err != nil {
			log.Fatalf("relay: server error: %v", err)
		}
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := httpServer.Shutdown(ctx); err != nil {
		log.Printf("relay: forced shutdown: %v", err)
	}
	if err := st.Close(); err != nil {
		log.Printf("relay: store close: %v", err)
	}
}
