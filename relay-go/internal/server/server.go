// Package server is the relay's HTTP surface. It accepts the encrypted
// envelopes the QUIRE-FORGE client posts and stores them without decrypting.
// Everything is explicit and fail-closed: no bearer token, no write.
package server

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"quire-forge/relay-go/internal/store"
)

// Server is the relay HTTP handler.
type Server struct {
	store *store.Store
	token string
	mux   *http.ServeMux
}

// New builds the relay server. token == "" disables auth (loopback dev only).
func New(st *store.Store, token string) *Server {
	s := &Server{store: st, token: token, mux: http.NewServeMux()}
	s.mux.HandleFunc("GET /healthz", s.healthz)
	s.mux.HandleFunc("POST /v1/{resource}/{docId}/operations", s.postOperation)
	s.mux.HandleFunc("GET /v1/{resource}/{docId}/operations", s.listOperations)
	s.mux.HandleFunc("GET /v1/{resource}/{docId}/operations/{operationId}", s.getOperation)
	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mux.ServeHTTP(w, r)
}

func writeJSON(w http.ResponseWriter, status int, body map[string]any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func (s *Server) healthz(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"ok": true,
		"service": "quire-forge-relay",
	})
}

func (s *Server) authorized(r *http.Request) bool {
	if s.token == "" {
		return true // loopback dev mode
	}
	header := r.Header.Get("Authorization")
	if !strings.HasPrefix(header, "Bearer ") {
		return false
	}
	return strings.TrimPrefix(header, "Bearer ") == s.token
}

func (s *Server) postOperation(w http.ResponseWriter, r *http.Request) {
	if !s.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"accepted": false, "result": "unauthorized"})
		return
	}

	workspaceID := r.Header.Get("X-Workspace-Id")
	if workspaceID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"accepted": false, "result": "workspace-id-missing"})
		return
	}

	var body store.Operation
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"accepted": false, "result": "invalid-json"})
		return
	}

	body.WorkspaceID = workspaceID
	body.Resource = r.PathValue("resource")
	body.DocID = r.PathValue("docId")
	if body.OperationID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"accepted": false, "result": "operation-id-missing"})
		return
	}

	created, err := s.store.PutOperation(body)
	if err != nil {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
			"accepted": false,
			"result":   "rejected",
			"error":    err.Error(),
		})
		return
	}

	result := "duplicate"
	if created {
		result = "stored"
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	writeJSON(w, status, map[string]any{
		"accepted":    true,
		"result":      result,
		"operationId": body.OperationID,
	})
}

func (s *Server) listOperations(w http.ResponseWriter, r *http.Request) {
	if !s.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"accepted": false, "result": "unauthorized"})
		return
	}
	workspaceID := r.Header.Get("X-Workspace-Id")
	if workspaceID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"accepted": false, "result": "workspace-id-missing"})
		return
	}
	ops, err := s.store.List(workspaceID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]any{"accepted": false, "result": "store-error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"operations": ops,
		"count":      len(ops),
	})
}

func (s *Server) getOperation(w http.ResponseWriter, r *http.Request) {
	if !s.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"accepted": false, "result": "unauthorized"})
		return
	}
	workspaceID := r.Header.Get("X-Workspace-Id")
	if workspaceID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"accepted": false, "result": "workspace-id-missing"})
		return
	}
	op, err := s.store.Get(workspaceID, r.PathValue("operationId"))
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]any{"accepted": false, "result": "not-found"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]any{"accepted": false, "result": "store-error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"accepted": true, "operation": op})
}

