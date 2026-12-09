import { EntryID, SearchResult, VaultEntrySearch, VaultSource, VaultSourceID } from "buttercup";

export type { SearchResult } from "buttercup";

interface SearchCache {
    [sourceID: string]: VaultEntrySearch;
}

const __searchCache: SearchCache = {};

export async function searchSingleVault(
    sourceID: VaultSourceID,
    term: string
): Promise<Array<SearchResult>> {
    const search = __searchCache[sourceID];
    if (!search) return [];
    const results = search.searchByTerm(term);
    const seenIDs = new Set<EntryID>([]);
    return results.filter(result => {
        if (seenIDs.has(result.id)) return false;
        seenIDs.add(result.id);
        return true;
    });
}

export async function updateSearchCaches(unlockedSources: Array<VaultSource>) {
    const missingVaults = Object.keys(__searchCache).filter(
        sourceID => !unlockedSources.find(source => source.id === sourceID)
    );
    for (const missing of missingVaults) {
        delete __searchCache[missing];
    }
    for (const source of unlockedSources) {
        __searchCache[source.id] = __searchCache[source.id] || new VaultEntrySearch([source.vault]);
    }
    await Promise.all(
        Object.keys(__searchCache).map(async sourceID => {
            await __searchCache[sourceID].prepare();
        })
    );
}
