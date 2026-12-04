import type { UmbPropertyDatasetContext, UmbPropertyValueData } from '@umbraco-cms/backoffice/property';
import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import { UmbControllerBase } from '@umbraco-cms/backoffice/class-api';
import { UmbVariantId } from '@umbraco-cms/backoffice/variant';
import type { UmbBlockDataValueModel } from '@umbraco-cms/backoffice/block';
import {
    Observable,
    UmbArrayState,
    UmbBooleanState,
    UmbClassState,
    UmbStringState,
} from '@umbraco-cms/backoffice/observable-api';
import { create } from 'mutative';
import type { PerplexContentBlocksBlock, PerplexContentBlocksBlockOnChangeFn } from '../types.js';
import { UMB_PROPERTY_DATASET_CONTEXT } from '@umbraco-cms/backoffice/property';

export class PerplexContentBlocksPropertyDatasetContext extends UmbControllerBase implements UmbPropertyDatasetContext {
    #block: PerplexContentBlocksBlock;
    #name: UmbStringState<string>;
    #properties: UmbArrayState<UmbBlockDataValueModel>;
    #variantId: UmbClassState<UmbVariantId>;
    #onChange: (block: PerplexContentBlocksBlock) => void;
    #editorAliasOf: (propertyAlias: string) => string | undefined;

    constructor(
        host: UmbControllerHost,
        name: string,
        block: PerplexContentBlocksBlock,
        onChange: PerplexContentBlocksBlockOnChangeFn,
        editorAliasOf: (propertyAlias: string) => string | undefined,
    ) {
        super(host);

        this.#block = block;
        this.#onChange = onChange;
        this.#editorAliasOf = editorAliasOf;

        this.#name = new UmbStringState(name);
        this.#properties = new UmbArrayState(block.content.values, p => p.alias + '#' + p.culture + '#' + p.segment);
        this.#variantId = new UmbClassState(UmbVariantId.CreateInvariant());

        this.name = this.#name.asObservable();
        this.properties = this.#properties.asObservable();
        this.readOnly = new UmbBooleanState(this.getReadOnly()).asObservable();

        this.provideContext(UMB_PROPERTY_DATASET_CONTEXT.contextAlias, this);
    }

    getEntityType() {
        return 'element';
    }

    getName() {
        return this.#name.getValue();
    }

    getProperties(): Promise<Array<UmbPropertyValueData> | undefined> {
        return Promise.resolve(this.#properties.getValue());
    }

    /** Synchronous snapshot of the current block values (including unsaved edits). */
    getValues(): Array<UmbBlockDataValueModel> {
        return this.#properties.getValue() ?? [];
    }

    getReadOnly(): boolean {
        return false;
    }

    getUnique() {
        return this.#block.id;
    }

    getVariantId() {
        return this.#variantId.getValue();
    }

    readonly name: Observable<string | undefined>;
    readonly properties: Observable<Array<UmbPropertyValueData>>;
    readonly readOnly: Observable<boolean>;
    readonly propertyVariantId? = () => Promise.resolve(this.#variantId.asObservable());

    async propertyValueByAlias<ReturnType = unknown>(propertyAlias: string) {
        return this.#properties.asObservablePart(props => {
            if (!Array.isArray(props)) return undefined;
            return props.find(prop => prop.alias === propertyAlias && prop.culture == null && prop.segment == null)
                ?.value as ReturnType;
        });
    }

    async setPropertyValue(propertyAlias: string, value: unknown) {
        const values = create(this.#properties.getValue() ?? [], props => {
            let item = props.find(prop => prop.alias === propertyAlias && prop.culture == null && prop.segment == null);

            if (item == null) {
                // Umbraco.AI reads editorAlias to serialize a block value, so an empty one drops the property.
                item = {
                    alias: propertyAlias,
                    editorAlias: this.#editorAliasOf(propertyAlias) ?? '',
                    culture: null,
                    segment: null,
                    entityType: '',
                };
                props.push(item);
            }

            item.value = value;
        });

        this.#properties.setValue(values);

        this.#block = create(this.#block, block => {
            block.content.values = values;
        });

        this.#onChange(this.#block);
    }
}
