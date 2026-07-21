import type { ExcDatabase } from "./database";
import {
  createDocument,
  duplicateDocument,
  MAX_DOCUMENT_TITLE_LENGTH,
  normalizeTitle,
  type DocumentRecord,
  type PersistedExcalidrawScene,
} from "./documentModel";

interface RepositoryClock {
  createId: () => string;
  now: () => number;
}

export type RestoreMode = "merge" | "replace";

const defaultClock: RepositoryClock = {
  createId: () => crypto.randomUUID(),
  now: () => Date.now(),
};

export class DocumentNotFoundError extends Error {
  constructor(id: string) {
    super(`Document ${id} was not found`);
    this.name = "DocumentNotFoundError";
  }
}

export class DocumentRepository {
  constructor(
    private readonly database: ExcDatabase,
    private readonly clock: RepositoryClock = defaultClock,
  ) {}

  async list(): Promise<DocumentRecord[]> {
    return this.database.documents.orderBy("updatedAt").reverse().toArray();
  }

  async get(id: string): Promise<DocumentRecord | undefined> {
    return this.database.documents.get(id);
  }

  async create(title = "Untitled drawing"): Promise<DocumentRecord> {
    const uniqueTitle = await this.createUniqueTitle(title);
    const document = createDocument({
      id: this.clock.createId(),
      now: this.clock.now(),
      title: uniqueTitle,
    });
    await this.database.documents.add(document);
    return document;
  }

  async add(document: DocumentRecord): Promise<void> {
    await this.database.documents.add(structuredClone(document));
  }

  async importScene(
    title: string,
    scene: PersistedExcalidrawScene,
  ): Promise<DocumentRecord> {
    const document = createDocument({
      id: this.clock.createId(),
      now: this.clock.now(),
      title: await this.createUniqueTitle(title),
    });
    document.scene = structuredClone(scene);
    await this.database.documents.add(document);
    return document;
  }

  async rename(id: string, title: string): Promise<DocumentRecord> {
    const document = await this.requireDocument(id);
    const renamed: DocumentRecord = {
      ...document,
      title: normalizeTitle(title),
      updatedAt: this.clock.now(),
    };
    await this.database.documents.put(renamed);
    return renamed;
  }

  async saveScene(
    id: string,
    scene: PersistedExcalidrawScene,
  ): Promise<DocumentRecord> {
    const document = await this.requireDocument(id);
    const saved: DocumentRecord = {
      ...document,
      updatedAt: this.clock.now(),
      scene: structuredClone(scene),
    };
    await this.database.documents.put(saved);
    return saved;
  }

  async duplicate(id: string): Promise<DocumentRecord> {
    const source = await this.requireDocument(id);
    const duplicate = duplicateDocument(source, {
      id: this.clock.createId(),
      now: this.clock.now(),
    });
    duplicate.title = await this.createUniqueTitle(duplicate.title);
    await this.database.documents.add(duplicate);
    return duplicate;
  }

  async delete(id: string): Promise<void> {
    await this.requireDocument(id);
    await this.database.documents.delete(id);
  }

  async replaceAll(documents: DocumentRecord[]): Promise<void> {
    await this.database.transaction("rw", this.database.documents, async () => {
      await this.database.documents.clear();
      await this.database.documents.bulkAdd(structuredClone(documents));
    });
  }

  async restore(
    documents: DocumentRecord[],
    mode: RestoreMode,
  ): Promise<number> {
    return this.database.transaction("rw", this.database.documents, async () => {
      const incoming = structuredClone(documents);
      if (mode === "replace") {
        await this.database.documents.clear();
        await this.database.documents.bulkAdd(incoming);
        return incoming.length;
      }

      const existing = await this.database.documents.toArray();
      const ids = new Set(existing.map((document) => document.id));
      const titles = new Set(
        existing.map((document) => document.title.toLocaleLowerCase()),
      );

      for (const document of incoming) {
        while (ids.has(document.id)) document.id = this.clock.createId();
        document.title = findAvailableTitle(document.title, titles);
        ids.add(document.id);
        titles.add(document.title.toLocaleLowerCase());
      }

      await this.database.documents.bulkAdd(incoming);
      return incoming.length;
    });
  }

  private async requireDocument(id: string): Promise<DocumentRecord> {
    const document = await this.get(id);
    if (!document) {
      throw new DocumentNotFoundError(id);
    }
    return document;
  }

  private async createUniqueTitle(title: string): Promise<string> {
    const existing = new Set(
      (await this.database.documents.toArray()).map((item) =>
        item.title.toLocaleLowerCase(),
      ),
    );
    return findAvailableTitle(title, existing);
  }
}

function findAvailableTitle(title: string, existing: Set<string>): string {
  const base = normalizeTitle(title);
  if (!existing.has(base.toLocaleLowerCase())) return base;

  let suffix = 2;
  let candidate = "";
  do {
    const suffixText = ` ${suffix}`;
    candidate = `${base.slice(0, MAX_DOCUMENT_TITLE_LENGTH - suffixText.length)}${suffixText}`;
    suffix += 1;
  } while (existing.has(candidate.toLocaleLowerCase()));
  return candidate;
}
