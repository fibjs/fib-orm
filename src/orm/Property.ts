import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import cloneDeep from './cloneDeep';
import ORMError from "./Error";
import type { FxOrmModel } from './Typo/model';
import type { FxOrmNS } from './Typo/ORM';
import type { FxOrmProperty } from './Typo/property';

const KNOWN_TYPES = [
	"text", "number", "integer", "boolean", "date", "enum", "object",
	"binary", "point",  "serial"
] as const;

export function normalize 
(opts: {
	prop: FxOrmModel.ComplexModelPropertyDefinition
	name: string
	customTypes: FxOrmNS.ORM['customTypes']
	settings: FxOrmNS.ORM['settings']
}): FxOrmProperty.NormalizedProperty {
	const orig_prop = opts.prop as FxOrmProperty.NormalizedProperty
	let result_prop: FxOrmProperty.NormalizedProperty = orig_prop

	if (typeof opts.prop === "function") {
		const primitiveProp: FxOrmModel.ComplexModelPropertyDefinition = opts.prop 
		switch (primitiveProp.name) {
			case "String":
				result_prop = { type: "text" } as FxOrmProperty.NormalizedProperty;
				break;
			case "Number":
				result_prop = { type: "number" } as FxOrmProperty.NormalizedProperty;
				break;
			case "Boolean":
				result_prop = { type: "boolean" } as FxOrmProperty.NormalizedProperty;
				break;
			case "Date":
				result_prop = { type: "date" } as FxOrmProperty.NormalizedProperty;
				break;
			case "Object":
				result_prop = { type: "object" } as FxOrmProperty.NormalizedProperty;
				break;
			case "Buffer":
				result_prop = { type: "binary" } as FxOrmProperty.NormalizedProperty;
				break;
		}
	} else if (typeof opts.prop === "string") {
		result_prop = {
			type: opts.prop
		} as FxOrmProperty.NormalizedProperty;
	} else if (Array.isArray(opts.prop)) {
		result_prop = { type: "enum", values: opts.prop } as FxOrmProperty.NormalizedProperty;
	} else {
		result_prop = cloneDeep<FxOrmProperty.NormalizedProperty>(orig_prop);
	}

	if (!KNOWN_TYPES.includes(result_prop.type as any) && !(result_prop.type in opts.customTypes)) {
		throw new ORMError("Unknown property type: " + result_prop.type, 'NO_SUPPORT');
	}

	if (!result_prop.hasOwnProperty("required") && opts.settings.get("properties.required")) {
		result_prop.required = true;
	}

	// Defaults to true. Setting to false hides properties from JSON.stringify(modelInstance).
	if (!result_prop.hasOwnProperty("enumerable") || result_prop.enumerable === true) {
		result_prop.enumerable = true;
	}

	// Defaults to true. Rational means floating point here.
	if (result_prop.type == "number" && result_prop.rational === undefined) {
		result_prop.rational = true;
	}

	if (!('mapsTo' in result_prop)) {
		result_prop.mapsTo = opts.name
	}

	if (result_prop.type == "number" && result_prop.rational === false) {
		result_prop.type = "integer";
		delete result_prop.rational;
	}

	result_prop.name = opts.name;

	return result_prop;
};