import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import { UmbControllerBase } from '@umbraco-cms/backoffice/class-api';
import { UMB_BLOCK_WORKSPACE_CONTEXT, type UmbBlockDataValueModel } from '@umbraco-cms/backoffice/block';
import { UmbContentTypeStructureManager, type UmbContentTypeModel } from '@umbraco-cms/backoffice/content-type';
import { UmbDocumentTypeDetailRepository } from '@umbraco-cms/backoffice/document-type';
import { type Observable, UmbStringState } from '@umbraco-cms/backoffice/observable-api';
import { UmbVariantId } from '@umbraco-cms/backoffice/variant';
import type { PerplexContentBlocksBlock } from '../types.js';
import type { PerplexContentBlocksPropertyDatasetContext } from './perplex-content-blocks-dataset-context.js';

/**
 * Provides the block-workspace shape that Umbraco.AI's property actions look for under UMB_BLOCK_WORKSPACE_CONTEXT
 * (IS_BLOCK_WORKSPACE_CONTEXT, getUnique/getEntityType/getName, content.getValues/getData/setPropertyValue/structure).
 * Values are read from and written to the block's property dataset, so edits go through the same path as the editors.
 * Only the members consumed by Umbraco.AI are implemented; ContentBlocks blocks are always invariant.
 */
export class PerplexContentBlocksBlockWorkspaceContext extends UmbControllerBase {
    readonly IS_BLOCK_WORKSPACE_CONTEXT = true as const;
    readonly workspaceAlias = 'Perplex.ContentBlocks.Block';

    readonly #contentKey: string;
    readonly #contentTypeKey: string;
    readonly #dataset: PerplexContentBlocksPropertyDatasetContext;
    readonly #name: UmbStringState<string>;
    readonly #structure: UmbContentTypeStructureManager<UmbContentTypeModel>;

    readonly name: Observable<string | undefined>;

    readonly content: {
        getValues: () => Array<UmbBlockDataValueModel>;
        getData: () => { key: string; contentTypeKey: string; values: Array<UmbBlockDataValueModel> };
        getVariantId: () => UmbVariantId;
        setPropertyValue: (alias: string, value: unknown, variantId?: UmbVariantId) => Promise<void>;
        structure: UmbContentTypeStructureManager<UmbContentTypeModel>;
    };

    constructor(
        host: UmbControllerHost,
        name: string,
        block: PerplexContentBlocksBlock,
        dataset: PerplexContentBlocksPropertyDatasetContext,
    ) {
        super(host);

        this.#contentKey = block.content.key;
        this.#contentTypeKey = block.content.contentTypeKey;
        this.#dataset = dataset;
        this.#name = new UmbStringState(name);
        this.name = this.#name.asObservable();

        this.#structure = new UmbContentTypeStructureManager<UmbContentTypeModel>(
            this,
            new UmbDocumentTypeDetailRepository(this),
        );
        void this.#structure.loadType(this.#contentTypeKey);

        this.content = {
            getValues: () => this.#dataset.getValues(),
            getData: () => ({
                key: this.#contentKey,
                contentTypeKey: this.#contentTypeKey,
                values: this.#dataset.getValues(),
            }),
            getVariantId: () => UmbVariantId.CreateInvariant(),
            setPropertyValue: async (alias, value, variantId) => {
                if (variantId && !variantId.isInvariant()) {
                    throw new Error('ContentBlocks block values are invariant, a culture or segment cannot be written');
                }
                await this.#dataset.setPropertyValue(alias, value);
            },
            structure: this.#structure,
        };

        this.provideContext(UMB_BLOCK_WORKSPACE_CONTEXT.contextAlias, this);
    }

    getEntityType() {
        return 'block';
    }

    getUnique() {
        return this.#contentKey;
    }

    getName() {
        return this.#name.getValue();
    }

    getVariantId() {
        return UmbVariantId.CreateInvariant();
    }
}
