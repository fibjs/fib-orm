import type { FxOrmModel } from "../Typo/model";
import type { FxOrmNS } from "../Typo/ORM";

export default function (
    _orm: FxOrmNS.ORM,
    _plugin_opts: {
        enable: boolean
    }
): FxOrmNS.Plugin {
	function beforeDefine (
        _name: string,
        _properties: Record<string, FxOrmModel.ModelPropertyDefinition>,
        opts: FxOrmModel.ModelDefineOptions
    ) {
        opts.hooks = opts.hooks || {};
    }

    function define (_m: FxOrmModel.Model) {
    }

    return {
        beforeDefine,
        define
    } as any
}