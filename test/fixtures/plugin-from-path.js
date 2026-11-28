module.exports = function (orm, options) {
    return {
        define: function (model) {
            if (options && typeof options.onDefine === 'function')
                options.onDefine(model);
        }
    };
};
