module.exports = function (db, done) {
    db.define('loaded_model', {
        name: String
    });

    done();
};
