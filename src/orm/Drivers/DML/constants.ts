export const SpecialFieldsReason = {
    MYSQL_POINT: 0
} as const;

export type SpecialFieldsReason = typeof SpecialFieldsReason[keyof typeof SpecialFieldsReason];