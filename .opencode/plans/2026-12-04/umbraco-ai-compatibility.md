## Task
Umbraco.AI prompt property actions don't work on properties inside Perplex.ContentBlocks blocks: the action only knows document workspaces and `UMB_BLOCK_WORKSPACE_CONTEXT`, so for ContentBlocks it serializes the document, sends a `<blockId>_`-prefixed property alias and gets an empty value ("The AI returned an empty result"). Fix it in Perplex.ContentBlocks so block properties behave like native Umbraco blocks (request with `elementType: "block"`, element id, element type alias, real property alias, block values; Insert writes into the block).

## Decisions
- **Drop the `<blockId>_` alias prefix on nested `<umb-property>`s and scope modal routes per block with an `UmbRoutePathAddendumContext` (addendum = block id) in `pcb-block`**, the same mechanism Umbraco's `UmbBlockEntryContext` uses. The prefix (commit f0373ed) only existed to keep modal route paths unique; Umbraco.AI sends `UMB_PROPERTY_CONTEXT.getAlias()` and resolves scope/value schema server-side by element type + property alias, so the prefix must go. Wrong if a property editor builds route paths from the alias without the addendum context.
- **Each `pcb-block` provides a block-workspace-shaped context under `UMB_BLOCK_WORKSPACE_CONTEXT`** (`IS_BLOCK_WORKSPACE_CONTEXT`, entity type `block`, unique = `block.content.key`, `content.getValues/getData/setPropertyValue/structure`), backed by the existing dataset. Rejected: a full `UmbBlockWorkspaceContext` (needs block manager/entries contexts). Risk: all workspace tokens share alias `UmbWorkspaceContext`; consumers inside a block that ask for the document/content workspace without `passContextAliasMatches()` now stop at the block context — the same situation as Umbraco's inline Block List editing.
- No version bump in `Directory.Build.props` (left to the release).

## Key files
- `src/Perplex.ContentBlocks.StaticAssets/src/components/block/pcb-block.ts` — route addendum, real aliases, creates dataset + block workspace context.
- `src/Perplex.ContentBlocks.StaticAssets/src/editor/perplex-content-blocks-block-workspace-context.ts` — the block workspace context.
- `src/Perplex.ContentBlocks.StaticAssets/src/editor/perplex-content-blocks-dataset-context.ts` — no alias prefix, sync `getValues()`, fills `editorAlias` for new values (Umbraco.AI skips values without one).

## Verification
`pnpm build` in `src/Perplex.ContentBlocks.StaticAssets`; in the backoffice run an AI prompt on a block property (request has `elementType: "block"` and the real alias, Insert updates the block) and open a picker modal in two blocks of the same type.

## Known limits
- Inside a block, consumers of the content workspace without `passContextAliasMatches()` stop at the block context: RTE / Block List / Grid / Single skip their culture-variance warning; a Collection editor loses the document collection context.
- Each opened block loads its element type once more for the structure manager (could reuse the editor's cache).
- `setPropertyValue` rejects non-invariant variant ids (blocks are invariant).
- Pre-existing, untouched: the dataset keeps the block it was created with, so a property edit after a layout change may revert the layout.
