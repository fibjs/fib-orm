// Legacy sql-ddl-sync tests. The should-based fixtures and dialect tests were
// removed because they depended on the pre-TS build layout and external
// database setup; integration/basic and integration/sql are self-contained.
run('./integration/basic')
run('./integration/sql')
