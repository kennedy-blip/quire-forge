// Package store is the relay's persistence layer. It keeps an append-only log
// of encrypted operations in a single JSON document and plus a small audit log
// of every write. It never sees plaintext; the relay stores what it receives,
// and only deduplicates by (workspaceId, operationId).
package store

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"sync"
	"time"
)

const (
	maxEnvelopeBytes = 262144 // 256 KiB - matches the JS-side payload guard
	maxWorkspaceLen  = 128
	maxResourceLen   = 32
)

var (
	uuidRe     = regexp.MustCompile(`^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$`)
	resourceRe = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)
)

// ErrNotFound is returned when the requested operation is not present.
var ErrNotFound = errors.New("not found")

// Operation is one stored, encrypted envelope. The payload fields are carried
// verbatim from the app; the relay never inspects or decrypts them.
type Operation struct {
	WorkspaceID   string `json:"workspaceId"`
	OperationID   string `json:"operationId"`
	Resource      string `json:"resource"`
	DocID         string `json:"docId"`
	Kind          string `json:"kind"`
	SaltB64       string `json:"saltB64"`
	IVB64         string `json:"ivB64"`
	CiphertextB64 string `json:"ciphertextB64"`
	KDFVersion    int    `json:"kdfVersion"`
	ReceivedAt    string `json:"receivedAt"`
}

// Event is one append-only audit entry.
type Event struct {
	At       string `json:"at"`
	Action   string `json:"action"`
	Workspace string `json:"workspaceId"`
	Detail   string `json:"detail"`
}

// Store is a JSON-file-backed, in-memory-indexed operation log.
type Store struct {
	mu        sync.Mutex
	path      string
	auditPath string
	data      map[string]Operation // key: workspaceId|operationId
	audit     []Event
}

// Open opens (or initializes) a store rooted at dir.
func Open(dir string) (*Store, error) {
	if dir == "" {
		return nil, errors.New("store: empty data directory")
	}
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, fmt.Errorf("store: mkdir: %w", err)
	}
	s := &Store{
		path:      filepath.Join(dir, "operations.json"),
		auditPath: filepath.Join(dir, "audit.log"),
		data:      make(map[string]Operation),
	}
	if err := s.loadLocked(); err != nil {
		return nil, err
	}
	return s, nil
}

// loadLocked reads the operations file. Callers must hold no lock.
func (s *Store) loadLocked() error {
	raw, err := os.ReadFile(s.path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return fmt.Errorf("store: read: %w", err)
	}
	var rows []Operation
	if err := json.Unmarshal(raw, &rows); err != nil {
		return fmt.Errorf("store: parse operations: %w", err)
	}
	for _, row := range rows {
		s.data[s.key(row.WorkspaceID, row.OperationID)] = row
	}
	return nil
}

func (s *Store) key(workspaceID, operationID string) string {
	return workspaceID + "|" + operationID
}

// Close flushes in-memory state to disk.
func (s *Store) Close() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.flushLocked()
}

// PutOperation stores one envelope. It reports whether the operation was new
// (true) or was a duplicate (false). The operation is validated before it is
// stored, so the relay never persists garbage.
func (s *Store) PutOperation(op Operation) (bool, error) {
	if err := validateOperation(op); err != nil {
		return false, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	id := s.key(op.WorkspaceID, op.OperationID)
	if _, exists := s.data[id]; exists {
		s.appendAuditLocked("duplicate", op.WorkspaceID, op.OperationID)
		if err := s.flushLocked(); err != nil {
			return false, err
		}
		return false, nil
	}

	op.ReceivedAt = time.Now().UTC().Format(time.RFC3339Nano)
	s.data[id] = op
	s.appendAuditLocked("stored", op.WorkspaceID, op.OperationID)
	if err := s.flushLocked(); err != nil {
		return false, err
	}
	return true, nil
}

// Get returns one operation by id.
func (s *Store) Get(workspaceID, operationID string) (Operation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	op, ok := s.data[s.key(workspaceID, operationID)]
	if !ok {
		return Operation{}, ErrNotFound
	}
	return op, nil
}

// List returns all operations for a workspace, ordered by receivedAt.
func (s *Store) List(workspaceID string) ([]Operation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []Operation{}
	for _, op := range s.data {
		if op.WorkspaceID == workspaceID {
			out = append(out, op)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ReceivedAt < out[j].ReceivedAt })
	return out, nil
}

// Count returns the number of operations stored.
func (s *Store) Count(workspaceID string) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	n := 0
	for _, op := range s.data {
		if workspaceID == "" || op.WorkspaceID == workspaceID {
			n++
		}
	}
	return n
}

func validateOperation(op Operation) error {
	if op.WorkspaceID == "" || len(op.WorkspaceID) > maxWorkspaceLen {
		return errors.New("store: workspaceId missing or too long")
	}
	if !uuidRe.MatchString(op.WorkspaceID) {
		return errors.New("store: workspaceId must be a lowercase UUID")
	}
	if !uuidRe.MatchString(op.OperationID) {
		return errors.New("store: operationId must be a lowercase UUID")
	}
	if !resourceRe.MatchString(op.Resource) {
		return errors.New("store: resource not allowed")
	}
	if op.DocID == "" || len(op.DocID) > 256 {
		return errors.New("store: docId missing or too long")
	}
	if op.Kind == "" || len(op.Kind) > 32 {
		return errors.New("store: kind missing")
	}
	if op.SaltB64 == "" || op.IVB64 == "" || op.CiphertextB64 == "" {
		return errors.New("store: encrypted envelope is incomplete")
	}
	if len(op.CiphertextB64) > maxEnvelopeBytes {
		return errors.New("store: payload too large")
	}
	if op.KDFVersion != 1 {
		return errors.New("store: kdfVersion must be 1")
	}
	return nil
}

func (s *Store) appendAuditLocked(action, workspaceID, detail string) {
	digest := sha256.Sum256([]byte(action + "|" + workspaceID + "|" + detail))
	s.audit = append(s.audit, Event{
		At:       time.Now().UTC().Format(time.RFC3339Nano),
		Action:   action,
		Workspace: workspaceID,
		Detail:   hex.EncodeToString(digest[:6]),
	})
	if len(s.audit) > 1000 {
		s.audit = s.audit[len(s.audit)-1000:]
	}
}

// Audit returns a copy of the recent audit log.
func (s *Store) Audit() []Event {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]Event, len(s.audit))
	copy(out, s.audit)
	return out
}

func (s *Store) flushLocked() error {
	rows := make([]Operation, 0, len(s.data))
	for _, op := range s.data {
		rows = append(rows, op)
	}
	sort.Slice(rows, func(i, j int) bool {
		if rows[i].WorkspaceID != rows[j].WorkspaceID {
			return rows[i].WorkspaceID < rows[j].WorkspaceID
		}
		return rows[i].OperationID < rows[j].OperationID
	})
	raw, err := json.MarshalIndent(rows, "", "  ")
	if err != nil {
		return fmt.Errorf("store: marshal: %w", err)
	}
	if err := os.WriteFile(s.path, raw, 0o600); err != nil {
		return fmt.Errorf("store: write: %w", err)
	}
	auditRaw, err := json.MarshalIndent(s.audit, "", "  ")
	if err != nil {
		return fmt.Errorf("store: marshal audit: %w", err)
	}
	if err := os.WriteFile(s.auditPath, auditRaw, 0o600); err != nil {
		return fmt.Errorf("store: write audit: %w", err)
	}
	return nil
}

