export namespace FxOrmSettings {
    export interface SettingInstance {
        set(key: string, value: any): SettingInstance
        get(key: string, def?: (...args: any[]) => any): any
        unset(): SettingInstance
    }

    class Settings {
        constructor(settings: any);
        
        static Container: any;

        static defaults(): {
            properties: {
                primary_key: string;
                association_key: string;
                required: boolean;
            };

            instance: {
                identityCache: boolean | number;
                identityCacheSaveCheck: boolean;
                autoSave: boolean;
                autoFetch: boolean;
                autoFetchLimit: number;
                cascadeRemove: boolean;
                returnAllErrors: boolean;
            };

            connection: {
                reconnect: boolean;
                poll: boolean;
                debug: boolean;
            };
        };
    }

    export type ISettings = Settings;

    export var settings: SettingInstance;

}