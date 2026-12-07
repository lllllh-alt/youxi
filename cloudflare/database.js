// Adapt Cloudflare's durable SQLite to the synchronous queries used by the app.
export function durableDatabase(storage) {
  const sql=storage.sql;
  return {
    exec(query) {
      const cleaned=query.replace(/PRAGMA (journal_mode=WAL|busy_timeout=3000);?/gi,'');
      if (cleaned.trim()) sql.exec(cleaned).toArray();
    },
    prepare(query) {
      const rows=(args)=>sql.exec(query,...args).toArray();
      return {
        all(...args) { return rows(args); },
        get(...args) { return rows(args)[0]; },
        run(...args) {
          rows(args);
          return sql.exec('SELECT last_insert_rowid() AS lastInsertRowid, changes() AS changes').one();
        }
      };
    },
    transactionSync(action) { return storage.transactionSync(action); },
    close() {}
  };
}
