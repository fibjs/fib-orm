export namespace FxSqlAggregation {
	export type AggregationFunction = (...args: any[]) => any

	export interface SupportedAggregationsMixin {
		abs: AggregationFunction
		ceil: AggregationFunction
		floor: AggregationFunction
		round: AggregationFunction
		avg: AggregationFunction
		min: AggregationFunction
		max: AggregationFunction
		log: AggregationFunction
		log2: AggregationFunction
		log10: AggregationFunction
		exp: AggregationFunction
		power: AggregationFunction
		acos: AggregationFunction
		asin: AggregationFunction
		atan: AggregationFunction
		cos: AggregationFunction
		sin: AggregationFunction
		tan: AggregationFunction
		conv: AggregationFunction
		random: AggregationFunction
		rand: AggregationFunction
		radians: AggregationFunction
		degrees: AggregationFunction
		sum: AggregationFunction
		count: AggregationFunction
		distinct: AggregationFunction
	}

	export type SupportedAggregationFunction = keyof SupportedAggregationsMixin
}