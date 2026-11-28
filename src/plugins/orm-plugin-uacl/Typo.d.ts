/**
 * Type surface for the optional UACL plugin.  The plugin predates the
 * TypeScript migration and is not part of the ORM core package entry points;
 * these declarations keep it inside `fibjs --check` without leaking its
 * internal namespaces into the core typings.
 */
declare namespace FxORMPluginUACLNS {
    type ACLKeyType = string

    interface Node<DTYPE = any, TREE = any> {
        id: any
        parent: Node | null
        root: any
        children: Node[]

        leftEdge: number
        rightEdge: number
        data?: DTYPE

        readonly _depth: number | null
        readonly descendantCount: number
        readonly layer: number
        readonly isRoot: boolean
        readonly hasRoot: any
        readonly breadCrumbs: Node[]

        addChildNode(node: Node): Node
        removeChildNode(node: Node): boolean
        remove(): boolean
        toJSON(): JsonifiedNode
    }

    interface RootNode<TREE = any> extends Node<any, TREE> {
        id: null
        parent: any
        tree: TREE
        clear(): number
    }

    interface Tree<NTYPE = any> {
        root: any
        nodeSet: Set<NTYPE>

        readonly nodeCount: number
        readonly nodes: NTYPE[]
        readonly nonRootNodes: NTYPE[]

        hasNode(node: NTYPE): boolean
        clear(): number
        toJSON(): any
    }

    interface ACLNode extends Node<any, any> {
        oacl: any

        push(
            target: {
                type: FxORMPluginUACLInternal.ACLStorageItem['target']['type']
                id: any
            },
            opts?: ACLNodePushOpts
        ): any
        pull(opts?: ACLNodePullOpts): any
        revoke(opts?: ACLNodeRevokeOpts): any
        could(action: ACLKeyType, uaci: string, askedFields: any[]): any
    }

    interface ACLTree extends Tree<ACLNode> {
        name: string
        type: FxORMPluginUACLInternal.GRANT_TYPE
        _tree_stores: any
        routing: any

        load(opts?: ACLTreePersistOptions): any
        persist(opts?: ACLTreePersistOptions): any
        revoke(opts?: ACLTreeRevokeOptions): any
        can(action: ACLKeyType, uaci: string, askedFields: any[]): any
        grant(uaci: string, oacl: any, opts?: { puaci?: string }): any
        reset(): any
        find(opts: { uaci: string }): ACLNode | null
    }

    interface ACLNodeConstructorOptions {
        id?: any
        parent?: any
        children?: any
        data?: any
        oacl?: any
    }

    interface ACLNodePullOpts {
        sync?: boolean
        [key: string]: any
    }

    interface ACLNodePushOpts {
        sync?: boolean
        [key: string]: any
    }

    interface ACLNodeRevokeOpts {
        sync?: boolean
        [key: string]: any
    }

    interface ACLTreePersistOptions {
        uaci?: string
        sync?: boolean
        [key: string]: any
    }

    interface ACLTreeRevokeOptions {
        uaci?: string
        sync?: boolean
        [key: string]: any
    }

    type ACLTreeStorageRoutingConfigurationGenerator = (opts?: any) => any

    type JsonifiedNode = any
    type NodeConstructorOptions = any
}

declare namespace FxORMPluginUACLInternal {
    type GRANT_TYPE = string

    interface ACLMessage {
        payload?: any
        [key: string]: any
    }

    interface ACLMessagePayload {
        [key: string]: any
    }

    interface ACLMessagePayloadGrant {
        verb?: string
        uids?: string[]
        roles?: string[]
        uacis?: string[]
        oacl?: any
        [key: string]: any
    }

    interface ACLMessageResult<T = any> {
        success?: any
        error?: any
        result?: T
        [key: string]: any
    }

    interface ACLStorageItem {
        target: {
            type: string
            id: any
        }
        [key: string]: any
    }
}

interface FxOrmPluginUACLOptions {
    defineUACLInMainORM?: boolean
    orm?: any
    [key: string]: any
}

type FxOrmPluginUACL = (orm: any, plugin_opts?: FxOrmPluginUACLOptions) => any

interface Class_LruCache {
    has(key: any): boolean
    get(key: any): any
    set(key: any, value: any): any
}
