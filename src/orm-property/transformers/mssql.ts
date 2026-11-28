import type { IPropTransformer, IProperty, PropertyType, __StringType } from "../Property"
import { COLUMN_NUMER_TYPE_IDX, filterPropertyDefaultValue } from "../Utils"

export type ColumnType_MSSQL = PropertyType

export interface ColumnInfoMSSQL {
    COLUMN_NAME?: string
    DATA_TYPE?: string
    CHARACTER_MAXIMUM_LENGTH?: number | string
    NUMERIC_PRECISION?: number | string
    NUMERIC_SCALE?: number | string
    IS_NULLABLE?: __StringType<'YES' | 'NO'>
    COLUMN_DEFAULT?: any
    IS_IDENTITY?: number | string | boolean
    COMMENT?: string

    column_name?: string
    data_type?: string
    character_maximum_length?: number | string
    numeric_precision?: number | string
    numeric_scale?: number | string
    is_nullable?: __StringType<'YES' | 'NO'>
    column_default?: any
    is_identity?: number | string | boolean
    comment?: string
}

const columnSizes = {
    integer: {
        [COLUMN_NUMER_TYPE_IDX.SHORT]: 'SMALLINT',
        [COLUMN_NUMER_TYPE_IDX.INTEGER]: 'INT',
        [COLUMN_NUMER_TYPE_IDX.LONG]: 'BIGINT'
    },
    floating: {
        [COLUMN_NUMER_TYPE_IDX.FLOAT]: 'REAL',
        [COLUMN_NUMER_TYPE_IDX.DOUBLE]: 'FLOAT'
    }
};

function normalizeColInfo(colInfo: ColumnInfoMSSQL): ColumnInfoMSSQL {
    const toStringOrEmpty = (value: unknown) => value ? value.toString() : '';

    return {
        COLUMN_NAME: toStringOrEmpty(colInfo.COLUMN_NAME ?? colInfo.column_name),
        DATA_TYPE: toStringOrEmpty(colInfo.DATA_TYPE ?? colInfo.data_type),
        CHARACTER_MAXIMUM_LENGTH: toStringOrEmpty(
            colInfo.CHARACTER_MAXIMUM_LENGTH ?? colInfo.character_maximum_length
        ),
        NUMERIC_PRECISION: toStringOrEmpty(
            colInfo.NUMERIC_PRECISION ?? colInfo.numeric_precision
        ),
        NUMERIC_SCALE: toStringOrEmpty(
            colInfo.NUMERIC_SCALE ?? colInfo.numeric_scale
        ),
        IS_NULLABLE: toStringOrEmpty(
            colInfo.IS_NULLABLE ?? colInfo.is_nullable
        ) as ColumnInfoMSSQL['IS_NULLABLE'],
        COLUMN_DEFAULT: colInfo.COLUMN_DEFAULT ?? colInfo.column_default,
        IS_IDENTITY: toStringOrEmpty(
            colInfo.IS_IDENTITY ?? colInfo.is_identity
        ),
        COMMENT: (colInfo.COMMENT ?? colInfo.comment) as ColumnInfoMSSQL['COMMENT'],
    };
}

function isIdentityColumn(colInfo: ColumnInfoMSSQL) {
    const v = colInfo.IS_IDENTITY ? colInfo.IS_IDENTITY.toString().toUpperCase() : '';
    return v === '1' || v === 'TRUE' || v === 'YES' || v === 'Y';
}

function cleanDefaultValue(value: any) {
    if (value === undefined || value === null) return value;

    let str = String(value).trim();
    // SQL Server wraps defaults like ((0)) or ('text').
    while (str.startsWith('(') && str.endsWith(')')) {
        str = str.slice(1, -1).trim();
    }
    if (str.length >= 2 && str.startsWith("'") && str.endsWith("'")) {
        str = str.slice(1, -1).replace(/''/g, "'");
    }
    return str;
}

function colInfoToProperty(colInfo: ColumnInfoMSSQL) {
    const property = {} as IProperty;
    const col = normalizeColInfo(colInfo);
    const type = col.DATA_TYPE!.toUpperCase();

    if (isIdentityColumn(col)) {
        property.serial = true;
        property.key = true;
        property.primary = true;
    }

    if (col.IS_NULLABLE && col.IS_NULLABLE.toUpperCase() === 'NO') {
        property.required = true;
    }
    if (col.COLUMN_DEFAULT !== undefined && col.COLUMN_DEFAULT !== null) {
        property.defaultValue = cleanDefaultValue(col.COLUMN_DEFAULT);
    }

    switch (type) {
        case 'TINYINT':
        case 'SMALLINT':
        case 'INT':
        case 'BIGINT':
            property.type = 'integer';
            property.size = COLUMN_NUMER_TYPE_IDX.INTEGER;
            if (type === 'TINYINT' || type === 'SMALLINT') property.size = COLUMN_NUMER_TYPE_IDX.SHORT;
            if (type === 'BIGINT') property.size = COLUMN_NUMER_TYPE_IDX.LONG;
            break;
        case 'REAL':
            property.type = 'number';
            property.rational = true;
            property.size = COLUMN_NUMER_TYPE_IDX.FLOAT;
            break;
        case 'FLOAT':
        case 'DECIMAL':
        case 'NUMERIC':
        case 'MONEY':
        case 'SMALLMONEY':
            property.type = 'number';
            property.rational = true;
            property.size = COLUMN_NUMER_TYPE_IDX.DOUBLE;
            break;
        case 'BIT':
            property.type = 'boolean';
            break;
        case 'DATE':
            property.type = 'date';
            break;
        case 'DATETIME':
        case 'DATETIME2':
        case 'SMALLDATETIME':
        case 'DATETIMEOFFSET':
        case 'TIME':
            property.type = 'date';
            property.time = true;
            break;
        case 'CHAR':
        case 'VARCHAR':
        case 'NCHAR':
        case 'NVARCHAR':
            property.type = 'text';
            if (col.CHARACTER_MAXIMUM_LENGTH !== undefined && col.CHARACTER_MAXIMUM_LENGTH !== '') {
                const size = parseInt(String(col.CHARACTER_MAXIMUM_LENGTH), 10);
                if (size < 0) {
                    property.big = true;
                } else {
                    property.size = size;
                }
            }
            break;
        case 'TEXT':
        case 'NTEXT':
        case 'XML':
            property.type = 'text';
            property.big = true;
            break;
        case 'BINARY':
        case 'VARBINARY':
        case 'IMAGE':
        case 'TIMESTAMP':
        case 'ROWVERSION':
            property.type = 'binary';
            break;
        case 'UNIQUEIDENTIFIER':
            property.type = 'text';
            break;
        case 'SQL_VARIANT':
            property.type = 'text';
            break;
        default:
            throw new Error(`Unknown property type '${type}'`);
    }

    if (property.serial) {
        property.type = 'serial';
    }

    property.mapsTo = col.COLUMN_NAME;

    if (col.COMMENT) {
        property.comment = String(col.COMMENT);
    }

    return property;
}

export const rawToProperty: IPropTransformer<ColumnInfoMSSQL>['rawToProperty'] = function (
    colInfo, _ctx
) {
    return {
        raw: colInfo,
        property: colInfoToProperty(colInfo)
    }
};

export const toStorageType: IPropTransformer<ColumnInfoMSSQL>['toStorageType'] = function (
    inputProperty, ctx
) {
    const property = { ...inputProperty }

    const result: ReturnType<IPropTransformer<ColumnInfoMSSQL>['toStorageType']> = {
        isCustom: false,
        property,
        typeValue: '',
    }

    if (property.type == 'number' && property.rational === false) {
        property.type = 'integer';
        delete property.rational;
    }

    switch (property.type) {
        case 'text':
            if (property.big) {
                result.typeValue = 'NVARCHAR(MAX)';
            } else {
                const size = Math.min(Math.max(parseInt(String(property.size), 10) || 255, 1), 4000);
                result.typeValue = `NVARCHAR(${size})`;
            }
            break;
        case 'integer':
            result.typeValue = (columnSizes.integer as Record<string, string>)[property.size!] || columnSizes.integer[COLUMN_NUMER_TYPE_IDX.INTEGER];
            break;
        case 'number':
            result.typeValue = (columnSizes.floating as Record<string, string>)[property.size!] || columnSizes.floating[COLUMN_NUMER_TYPE_IDX.DOUBLE];
            break;
        case 'serial':
            property.type = 'number';
            property.serial = true;
            property.key = true;
            result.typeValue = property.size === COLUMN_NUMER_TYPE_IDX.LONG
                ? 'BIGINT IDENTITY(1,1)'
                : 'INT IDENTITY(1,1)';
            break;
        case 'boolean':
            result.typeValue = 'BIT';
            break;
        case 'datetime':
            property.type = 'date';
            property.time = true;
            result.typeValue = 'DATETIME2';
            break;
        case 'date':
            result.typeValue = property.time ? 'DATETIME2' : 'DATE';
            break;
        case 'binary':
            result.typeValue = 'VARBINARY(MAX)';
            break;
        case 'object':
            result.typeValue = 'NVARCHAR(MAX)';
            break;
        case 'enum':
            result.typeValue = 'NVARCHAR(255)';
            break;
        case 'point':
            result.typeValue = 'NVARCHAR(MAX)';
            break;
        default:
            result.isCustom = true;
            break;
    }

    if (!result.typeValue && !result.isCustom) return result;

    if (property.required) {
        result.typeValue += ' NOT NULL';
    }

    if (result.isCustom) {
        if (ctx.customTypes?.[property.type]) {
            result.typeValue = ctx.customTypes?.[property.type].datastoreType(property, ctx)
        }
    } else if (property.hasOwnProperty('defaultValue') && property.defaultValue !== undefined) {
        if (property.type === 'date' && property.defaultValue === Date.now) {
            result.typeValue += ' DEFAULT GETDATE()';
        } else {
            const defaultValue = filterPropertyDefaultValue(property, ctx)
            result.typeValue += ' DEFAULT ' + ctx.escapeVal(defaultValue);
        }
    }

    return result;
}