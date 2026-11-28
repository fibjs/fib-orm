import type { FxSqlQueryColumns } from "../../../sql-query/Query";
import type { FxOrmDMLDriver } from "../../Typo/DMLDriver";
import type { FxOrmInstance } from "../../Typo/instance";
import type { FxOrmProperty } from "../../Typo/property";

export function safeParseJson<T extends object>(input: string | T, fallbackValue: any = {}): T {
	if (typeof input !== 'string') {
	  return input;
	}
  
	try {
	  return JSON.parse(input);
	} catch (e) {
	  return fallbackValue;
	}
  }

export function normalizePropertyValueOnFound (
	data: FxOrmInstance.InstanceDataPayload, property: FxOrmProperty.NormalizedProperty, ctx: {
		driver: FxOrmDMLDriver.DMLDriver,
	}
) {
	if (ctx.driver.db.type !== 'mysql') return ;

	if (property.type === 'point') {
		
	}
	return data;
}

export function pickPointTypeFields(
	dmlDriver: FxOrmDMLDriver.DMLDriver,
	modelProperties: Record<string, FxOrmProperty.NormalizedProperty>
): string[] {
	if (!['mysql', 'sqlite', 'dm'].includes(dmlDriver.db.type)) return [];

	return Object.values(modelProperties)
		.filter(p => p.type === 'point')
		.map(p => p.mapsTo!);
}

export function filterFieldsOnFind(ctx: {
	dmlDriver: FxOrmDMLDriver.DMLDriver,
	pointPropertiesMapsTo: string[],
}, ret: {
	selectFields: FxSqlQueryColumns.SelectInputArgType[],
}) {
	if (ctx.dmlDriver.db.type !== 'mysql') return ;

	ctx.pointPropertiesMapsTo.forEach(mapsTo => {
		const idx = ret.selectFields.indexOf(mapsTo);
		if (idx === -1) return ;
		
		ret.selectFields[idx] = {
			sql: `CONCAT('{','\"x\":', ST_X(${mapsTo}), ',','\"y\":', ST_Y(${mapsTo}),'}')`,
			as: mapsTo,
		}
	});
}

/**
 * @description for point from sqlite, which stored as text actually
 */
export function unwrapQuote(stringVal: string) {
    return stringVal.replace(/(?:^\'|\'$)/g, '')
}