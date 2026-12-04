import { PCBCategory, PCBCategoryWithDefinitions } from '../types';

export function getCategoriesForDefinition(definitionId: string, items: PCBCategoryWithDefinitions[]): PCBCategory[] {
    return items.filter(x => x.definitions[definitionId]).map(x => x.category);
}
