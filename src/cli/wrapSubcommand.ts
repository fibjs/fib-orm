/**
 * Minimal adapter over `cac` that keeps the declarative command shape used by
 * the CLI commands. Using the community `cac` package avoids fibjs-specific
 * CLI forks while preserving the existing option/input semantics.
 */
export interface WrapSubcommandOptions {
    name: string;
    aliases?: string[];
    inputs?: {
        required?: string;
        optional?: string[];
        rest?: string;
    };
    examples?: string[];
    usages?: string[];
    description?: string;
    options?: Record<string, string | { desc?: string; default?: any }>;
    onAction: (
        args: [required: any, optional: any[], rest: any],
        options: any
    ) => void;
}

export function wrapSubcommand (opt: WrapSubcommandOptions) {
    return (cli: any) => {
        const inputs = opt.inputs || {};
        let cmdName = opt.name;
        if (inputs.required)
            cmdName += ` ${inputs.required}`;
        if (inputs.optional)
            cmdName += ` ${inputs.optional.join(' ')}`;
        if (inputs.rest)
            cmdName += ` ${inputs.rest}`;

        const cmd = cli.command(cmdName, opt.description || '');

        Object.entries(opt.options || {}).forEach(([exp, optOrDesc]) => {
            let desc = '';
            let defaultVal: any;

            if (typeof optOrDesc === 'string') {
                desc = optOrDesc;
            } else if (optOrDesc && typeof optOrDesc === 'object') {
                desc = optOrDesc.desc || '';
                defaultVal = optOrDesc.default;
            }

            cmd.option(exp, desc, defaultVal !== undefined ? { default: defaultVal } : undefined);
        });

        (opt.aliases || []).forEach((alias: string) => cmd.alias(alias));
        (opt.examples || []).forEach((sample: string) => cmd.example(sample));
        (opt.usages || []).forEach((usage: string) => cmd.example(usage));

        cmd.action((...args: any[]) => {
            const options = args.pop();
            const required = inputs.required ? args.shift() : null;
            const rest = inputs.rest ? args.pop() : null;
            const optional = inputs.optional ? args : [];

            opt.onAction([required, optional, rest], options);
        });

        return cmd;
    };
}
