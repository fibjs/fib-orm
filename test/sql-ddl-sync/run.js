run('./integration/basic')
run('./integration/sql')

run('./integration/dialect-mysql')
run('./integration/dialect-sqlite')
run('./integration/dialect-postgresql')

run('./fixtures/property-meta')
run('./features/collection-comment')

if (process.env.URI)
    run('./run-db')
