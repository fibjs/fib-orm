import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const util = require('util');
import * as Hook from '../Hook';
import * as Utilities from '../Utilities';
import ORMError from "../Error";
import { ACCESSOR_KEYS, addAssociationInfoToModel } from './_utils';
import { listFindByChainOrRunSync } from '../Model';
import * as Helpers from '../Helpers';
import type { FxOrmInstance } from '../Typo/instance';
import type { FxOrmAssociation } from '../Typo/assoc';
import type { FxOrmModel } from '../Typo/model';
import type { FxOrmNS } from '../Typo/ORM';
import type { FxOrmDMLDriver } from '../Typo/DMLDriver';
import type { FxOrmQuery } from '../Typo/query';
import type { FxOrmCommon } from '../Typo/_common';

function noOperation (...args: any[]) {};

export function prepare (
	Model: FxOrmModel.Model,
	assocs: {
		one_associations: FxOrmAssociation.InstanceAssociationItem_HasOne[],
		many_associations: FxOrmAssociation.InstanceAssociationItem_HasMany[],
		extend_associations: FxOrmAssociation.InstanceAssociationItem_ExtendTos[],
	},
	opts: {
		db: FxOrmNS.ORM
	}
) {
	const { one_associations } = assocs;
	const { db } = opts;

	Model.hasOne = function (assoc_name, ext_model, assoc_options) {
		Utilities.disAllowOpForVModel(Model, 'model.hasOne');

		if (arguments[1] && !arguments[1].table) {
			assoc_options = arguments[1] as FxOrmAssociation.AssociationDefinitionOptions_HasOne
			ext_model = arguments[1] = null as unknown as FxOrmModel.Model
		}

		ext_model = ext_model || Model;
		assoc_name = assoc_name || ext_model.table;
		assoc_options = {...assoc_options};

		if (!assoc_name) {
			throw new Error(`[hasOne] association's name is required!`)
		} else if (typeof assoc_name !== 'string') {
			throw new Error(`[hasOne] association's name must be string!`)
		}

		Utilities.disAllowOpForVModel(ext_model, 'associated by model.hasOne');

		for (let i = 0; i < db.plugins.length; i++) {
			if (typeof db.plugins[i].beforeHasOne === "function") {
				(db.plugins[i].beforeHasOne as (...args: any[]) => any)(Model, {
					association_name: assoc_name,
					ext_model: ext_model,
					assoc_options
				})
			}
		}

		const associationSemanticNameCore = Utilities.formatNameFor("assoc:hasOne", assoc_name);	
		
		const association = {
			name           : assoc_name,
			model          : ext_model,

			field		   : null,
			reversed       : false,
			__for_extension: false,
			autoFetch      : false,
			autoFetchLimit : 2,
			required       : false,

			setAccessor	   : ACCESSOR_KEYS.set + associationSemanticNameCore,
			getAccessor	   : ACCESSOR_KEYS.get + associationSemanticNameCore,
			hasAccessor    : ACCESSOR_KEYS.has + associationSemanticNameCore,
			delAccessor    : null,
			
			modelFindByAccessor : assoc_options.modelFindByAccessor || (ACCESSOR_KEYS.modelFindBy + associationSemanticNameCore),

			...assoc_options,
			hooks		   : {...assoc_options.hooks},
		} as FxOrmAssociation.InstanceAssociationItem_HasOne;
		
		if (!association.reversed)
			association.delAccessor = ACCESSOR_KEYS['del'] + associationSemanticNameCore;
		
		Utilities.fillSyncVersionAccessorForAssociation(association);
		Utilities.addHookPatchHelperForAssociation(association);

		if (!association.field) {
			association.field = Utilities.formatAssociatedField(association.model, association.name, !!association.required, !!association.reversed);
		} else if (!association.__for_extension) {
			association.field = Utilities.wrapFieldObject({
				field: association.field, model: Model, altName: Model.table,
				mapsTo: association.mapsTo
			});
		}

		const normalizedField = association.field

		Utilities.convertPropToJoinKeyProp(normalizedField, { makeKey: false, required: !!association.required });

		one_associations.push(association);
		for (let k in normalizedField) {
			if (!normalizedField.hasOwnProperty(k)) {
				continue;
			}
			if (!association.reversed && !association.__for_extension) {
				Model.addProperty(
					util.extend({}, normalizedField[k], { klass: 'hasOne' }),
					false
				);
			}
		}

		if (association.reverse) {
			association.model.hasOne(association.reverse, Model, {
				reversed       : true,
				accessor       : association.reverseAccessor,
				reverseAccessor: undefined,
				field          : normalizedField,
				autoFetch      : association.autoFetch,
				autoFetchLimit : association.autoFetchLimit,
				hooks		   : assoc_options.reverseHooks
			});
		}

		const findByAccessorChainOrRunSync = function (is_sync: boolean = false) {
			return function () {
				var cb: FxOrmModel.ModelMethodCallback__Find | null = null,
					conditions: FxOrmQuery.QueryConditions__Find | null = null,
					options: FxOrmAssociation.ModelAssociationMethod__FindOptions = {};

				Helpers.selectArgs(arguments, (arg_type, arg) => {
					switch (arg_type) {
						case "function":
							cb = arg;
							break;
						case "object":
							if (conditions === null) {
								conditions = arg;
							} else {
								options = arg;
							}
							break;
					}
				})

				if (conditions === null) {
					throw new ORMError(`.${association.modelFindByAccessor}() is missing a conditions object`, 'PARAM_MISMATCH');
				}

				return listFindByChainOrRunSync(Model, 
					{},
					[
						{
							association_name: association.name,
							conditions: conditions!
						},
					],
					options,
					{ callback: cb || undefined, is_sync }
				);
			};
		}

		Model[association.modelFindByAccessor!] = findByAccessorChainOrRunSync();
		Model[association.modelFindBySyncAccessor!] = findByAccessorChainOrRunSync(true);

		addAssociationInfoToModel(Model, assoc_name, {
			type: 'hasOne',
			association
		});

		return this;
	};
};

export function extend (
	Model: FxOrmModel.Model,
	Instance: FxOrmInstance.Instance,
	Driver: FxOrmDMLDriver.DMLDriver,
	// extend target
	associations: FxOrmAssociation.InstanceAssociationItem_HasOne[],
	cfg: {
		assoc_opts: any,
	}
) {
	for (let i = 0; i < associations.length; i++) {
		extendInstance(Model, Instance, Driver, associations[i], cfg);
	}
};

export function autoFetch (
	Instance: FxOrmInstance.Instance,
	associations: FxOrmAssociation.InstanceAssociationItem[],
	opts: FxOrmAssociation.AutoFetchInstanceOptions,
	parallel: boolean
) {
	if (associations.length === 0)
		return undefined as any;

	Utilities.parallelQueryIfPossible(
		parallel,
		associations,
		(item) => autoFetchInstance(Instance, item, opts)
	)
};

function extendInstance(
	Model: FxOrmModel.Model,
	Instance: FxOrmInstance.Instance,
	Driver: FxOrmDMLDriver.DMLDriver,
	// extend target
	association: FxOrmAssociation.InstanceAssociationItem_HasOne,
	cfg: {
		assoc_opts: FxOrmAssociation.AssociationDefinitionOptions_HasOne,
	}
) {
	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.hasSyncAccessor, function (_has_opts?: FxOrmAssociation.AccessorOptions_has) {
		if (!Utilities.hasValues(Instance, Object.keys(association.field)))
			return false;
		
		try {
			const instance = association.model.getSync(
				Utilities.values(Instance, Object.keys(association.field)),
				_has_opts
			);

			return !!instance;
		} catch (error) {
			return false
		}
	});

	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.hasAccessor, function (this: any, _has_opts?: FxOrmAssociation.AccessorOptions_has, cb?: FxOrmCommon.GenericCallback<boolean>) {
		if (typeof _has_opts === "function") {
			cb = _has_opts as any;
			_has_opts = {};
		}

		process.nextTick(() => {
			const syncResponse = Utilities.catchBlocking<boolean>(Instance[association.hasSyncAccessor], [ _has_opts ]);
			Utilities.takeAwayResult(syncResponse as any, { no_throw: true, callback: cb })
		});

		return this;
	});

	const getAccessorChainOrRunSync = function  (
		opts: FxOrmModel.ModelOptions__Find = {},
		withOutCallbackWhenNonSync: boolean,
	): FxOrmQuery.IChainFind | FxOrmAssociation.InstanceAssociatedInstance | FxOrmAssociation.InstanceAssociatedInstance[] {
		const saveAndReturn = function (Assoc: FxOrmAssociation.InstanceAssociatedInstance | FxOrmAssociation.InstanceAssociatedInstance[]) {
			Instance[association.name] = Assoc;

			return Assoc;
		};
		
		let result: FxOrmAssociation.InstanceAssociatedInstance | FxOrmAssociation.InstanceAssociatedInstance[] = undefined as any;

		// process get reversed instance's original instance
		if (association.reversed) {
			let reverseHostInstances: FxOrmAssociation.InstanceAssociatedInstance[] | null = null;

			if (Utilities.hasValues(Instance, Model.id)) {
				const query_conds: FxOrmQuery.QueryConditions__Find = Utilities.getConditions(
					Model,
					Object.keys(association.field),
					Instance
				);
				
				if (withOutCallbackWhenNonSync) {
					return (association.model.find as any).call(association.model, query_conds, opts);
				}

				reverseHostInstances = association.model.findSync(query_conds, opts);
				result = saveAndReturn(reverseHostInstances || []);
			}

			return result;
		}
			
		let assocInstance: FxOrmAssociation.InstanceAssociatedInstance | null = null;
		if (Instance.isShell()) {
			Instance = Model.getSync(Utilities.values( Instance, Model.id )) as any

			if (!Utilities.hasValues(Instance, Object.keys(association.field)))
				return undefined as any;
				
			assocInstance = association.model.getSync(Utilities.values(Instance, Object.keys(association.field)), opts) as any;
			return saveAndReturn(assocInstance!);
		}
		
		if (Utilities.hasValues(Instance, Object.keys(association.field))) {
			assocInstance = association.model.getSync(
				Utilities.values( Instance, Object.keys(association.field) ),
				opts,
			);
			return saveAndReturn(assocInstance!);
		}
                return result as any;
	}

	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.getSyncAccessor, function (
		opts: FxOrmModel.ModelOptions__Find = {},
	): FxOrmAssociation.InstanceAssociatedInstance | FxOrmAssociation.InstanceAssociatedInstance[] {
		return getAccessorChainOrRunSync(opts, false) as FxOrmAssociation.InstanceAssociatedInstance | FxOrmAssociation.InstanceAssociatedInstance[];
	});

	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.getAccessor, function (this: any,
		opts?: FxOrmModel.ModelOptions__Find,
		cb?: FxOrmCommon.GenericCallback<FxOrmAssociation.InstanceAssociatedInstance>
	): FxOrmQuery.IChainFind {
		if (typeof opts === "function") {
			cb = opts as any;
			opts = {};
		}

		const withCallback = typeof cb === 'function';

		if (withCallback) {
			process.nextTick(() => {
				const syncResponse = Utilities.catchBlocking<FxOrmInstance.Instance>(getAccessorChainOrRunSync, [opts, !withCallback]);
				Utilities.takeAwayResult(syncResponse as any, { no_throw: true, callback: cb });
			});

			return this;
		}

		return getAccessorChainOrRunSync(opts, !withCallback) as FxOrmQuery.IChainFind;
	});

	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.setSyncAccessor, function (
		OtherInstance: FxOrmInstance.Instance | FxOrmInstance.Instance[]
	): FxOrmInstance.Instance | FxOrmInstance.Instance[] {
		const inst_arr = Array.isArray(OtherInstance) ? Array.from(OtherInstance) : [ OtherInstance ];

		let results = [] as FxOrmInstance.Instance[] | FxOrmInstance.Instance;
		let hookHandlr = null;

		const $ref = {
			instance: Instance,
			association: association.reversed ? null : OtherInstance,
			associations: association.reversed ? inst_arr : null,
			useChannel: Utilities.reusableChannelGenerator()
		} as FxOrmAssociation.__AssocHooksCtx;

		if (association.reversed) {
			hookHandlr = Utilities.makeHandlerDecorator({ thisArg: Instance }, () => {
				Instance.saveSync();

				const runReversed = function (other: FxOrmInstance.Instance) {
					Instance.$emit(`before:set:${association.name}`, other)

					Utilities.populateModelIdKeysConditions(Model, Object.keys(association.field), Instance, other, true);
					// link
					other.saveSync({}, { saveAssociations: false });
					
					Instance.$emit(`after:set:${association.name}`, other)

					return other;
				};
				results = Utilities.parallelQueryIfPossible(
					false,
					$ref.associations!,
					runReversed
				);
			})
		} else {
			hookHandlr = Utilities.makeHandlerDecorator({ thisArg: Instance }, () => {
				const runNonReversed = function (oinst: FxOrmInstance.Instance) {
					Instance.$emit(`before:set:${association.name}`, oinst)

					oinst.saveSync({}, { saveAssociations: false });

					Instance[association.name] = oinst;
					
					// TODO: on pre normalize stage, record linked associated key property name on build association
					// const idInHostSide = Object.keys(association.field)[0];
					// const idInOtherSide = association.model.keys[0];
					// Instance[idInHostSide] = oinst[idInOtherSide];

					Utilities.populateModelIdKeysConditions(association.model, Object.keys(association.field), oinst, Instance);

					Instance.$emit(`after:set:${association.name}`, oinst)

					return oinst;
				}
				
				results = runNonReversed($ref.association as FxOrmInstance.Instance)
				
				// link
				Instance.saveSync({}, { saveAssociations: false });
			})
		}

		Hook.wait(
			Instance,
			association.hooks[`beforeSet`],
			hookHandlr,
			Utilities.buildAssocHooksContext('beforeSet', { $ref })
		);
		Hook.trigger(Instance, association.hooks['afterSet'], Utilities.buildAssocHooksContext('afterSet', { $ref }));
		
		return results;
	});

	Utilities.addHiddenUnwritableMethodToInstance(Instance, association.setAccessor, function (this: any,
		OtherInstance: FxOrmInstance.Instance | FxOrmInstance.Instance[],
		cb?: FxOrmCommon.GenericCallback<FxOrmInstance.Instance>
	) {
		process.nextTick(() => {
			const syncResponse = Utilities.catchBlocking<FxOrmInstance.Instance | FxOrmInstance.Instance[]>(Instance[association.setSyncAccessor], [ OtherInstance ]);
			Utilities.takeAwayResult(syncResponse as any, { no_throw: true, callback: cb })
		});

		return this;
	});
	
	// only non-reversed could delete associated instance
	if (!association.reversed && !association.__for_extension) {
		Utilities.addHiddenUnwritableMethodToInstance(Instance, association.delSyncAccessor, function (this: any,
		) {
			const $ref = {
				instance: Instance,
				useChannel: Utilities.reusableChannelGenerator()
			} as Record<string, any>;
			Hook.wait(
				Instance,
				association.hooks[`beforeRemove`],
				Utilities.makeHandlerDecorator({ thisArg: Instance }, () => {
					Instance.$emit(`before:del:${association.name}`);
					for (let k in association.field) {
						if (association.field.hasOwnProperty(k)) {
							Instance[k] = null;
						}
					}

					Instance.saveSync({}, { saveAssociations: false });
					delete Instance[association.name];
					Instance.$emit(`after:del:${association.name}`)
				}),
				Utilities.buildAssocHooksContext('beforeRemove', { $ref })
			);
			Hook.trigger(Instance, association.hooks['afterRemove'], Utilities.buildAssocHooksContext('afterRemove', { $ref }));

			return this;
		}, {});

		Utilities.addHiddenUnwritableMethodToInstance(Instance, association.delAccessor, function (this: any,
			cb?: FxOrmCommon.ExecutionCallback<FxOrmInstance.Instance | FxOrmInstance.Instance[]>
		) {
			process.nextTick(() => {
				const syncResponse = Utilities.catchBlocking<FxOrmInstance.Instance | FxOrmInstance.Instance[]>(Instance[association.delSyncAccessor]);
				Utilities.takeAwayResult(syncResponse as any, { no_throw: true, callback: cb })
			});
			
			return this;
		});
	}
}

function autoFetchInstance(
	Instance: FxOrmInstance.Instance,
	association: FxOrmAssociation.InstanceAssociationItem,
	opts: FxOrmAssociation.AutoFetchInstanceOptions,
) {
	if (!Instance.saved())
		return undefined as any;

	if (!opts.hasOwnProperty("autoFetchLimit") || typeof opts.autoFetchLimit === "undefined") {
		opts.autoFetchLimit = association.autoFetchLimit;
	}

	if (opts.autoFetchLimit === 0 || (!opts.autoFetch && !association.autoFetch))
		return undefined as any;

	/**
	 * When we have a new non persisted instance for which the association field (eg owner_id)
	 * is set, we don't want to auto fetch anything, since `new Model(owner_id: 12)` takes no
	 * callback, and hence this lookup would complete at an arbitrary point in the future.
	 * The associated entity should probably be fetched when the instance is persisted.
	 */
	if (Instance.isPersisted()) {
		Instance[association.getSyncAccessor]({ autoFetchLimit: opts.autoFetchLimit - 1 });
	}

	return undefined as any;
}
