export function Tasks() {
  return (
    <div className="card">
      <div className="card-header">
        <h1 className="page-title">Tasks Module (Ready for Phase 2)</h1>
      </div>
      <div className="card-body">
        <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Auth, tenant isolation, and reporting hierarchy are ready. Next we will build Task CRUD,
          List / Board / Calendar views, comments, completion proof, and approval workflows here.
        </p>
      </div>
    </div>
  );
}
