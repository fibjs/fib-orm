const { addSqlQueryDialect } = require('../../src/sql-ddl-sync/Utils');

addSqlQueryDialect('fake', {
    escapeId: function (id) {
        return "$$" + id + "$$";
    },
    escapeVal: function (val) {
        return "^^" + val + "^^";
    }
});
