package store

import (
	"testing"
)

const (
	workspaceID = "11111111-1111-1111-1111-111111111111"
	operationID = "22222222-2222-2222-2222-222222222222"
)

func testOperation() Operation {
	return Operation{
		WorkspaceID:   workspaceID,
		OperationID:   operationID,
		Resource:      "projects",
		DocID:         "proj-1",
		Kind:          "create",
		SaltB64:       "c2FsdA==",
		IVB64:         "aXY=",
		CiphertextB64: "Y2lwaGVydGV4dA==",
		KDFVersion:    1,
	}
}

func TestOpenAndPut(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer st.Close()

	created, err := st.PutOperation(testOperation())
	if err != nil {
		t.Fatalf("PutOperation: %v", err)
	}
	if !created {
		t.Error("expected created=true on first store")
	}

	created, err = st.PutOperation(testOperation())
	if err != nil {
		t.Fatalf("PutOperation duplicate: %v", err)
	}
	if created {
		t.Error("expected created=false on duplicate store")
	}

	if got := st.Count(""); got != 1 {
		t.Errorf("Count = %d, want 1", got)
	}

	op, err := st.Get(workspaceID, operationID)
	if err != nil {
		t.Fatalf("Get: %v", err)
	}
	if op.OperationID != operationID {
		t.Errorf("unexpected operation: %+v", op)
	}
}

func TestValidation(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer st.Close()

	bad := testOperation()
	bad.WorkspaceID = "not-a-uuid"
	if _, err := st.PutOperation(bad); err == nil {
		t.Error("expected validation error for bad workspaceId")
	}

	bad = testOperation()
	bad.Resource = "../../etc"
	if _, err := st.PutOperation(bad); err == nil {
		t.Error("expected validation error for bad resource")
	}

	bad = testOperation()
	bad.Kind = ""
	if _, err := st.PutOperation(bad); err == nil {
		t.Error("expected validation error for missing kind")
	}

	bad = testOperation()
	bad.CiphertextB64 = ""
	if _, err := st.PutOperation(bad); err == nil {
		t.Error("expected validation error for missing ciphertext")
	}
}

func TestListOrdering(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer st.Close()

	for _, id := range []string{
		"33333333-3333-3333-3333-333333333333",
		"44444444-4444-4444-4444-444444444444",
	} {
		op := testOperation()
		op.OperationID = id
		if _, err := st.PutOperation(op); err != nil {
			t.Fatalf("PutOperation: %v", err)
		}
	}

	ops, err := st.List(workspaceID)
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if len(ops) != 2 {
		t.Fatalf("List returned %d operations, want 2", len(ops))
	}
	if ops[0].ReceivedAt > ops[1].ReceivedAt {
		t.Error("List is not ordered by receivedAt")
	}
}

func TestAudit(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer st.Close()

	if _, err := st.PutOperation(testOperation()); err != nil {
		t.Fatalf("PutOperation: %v", err)
	}
	log := st.Audit()
	if len(log) == 0 {
		t.Fatal("audit log is empty after a write")
	}
	if log[len(log)-1].Action != "stored" {
		t.Errorf("last audit action = %s, want stored", log[len(log)-1].Action)
	}
	if len(log[len(log)-1].Detail) != 12 {
		t.Errorf("audit detail = %q, want 12-char hex prefix", log[len(log)-1].Detail)
	}
}
