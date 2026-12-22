// Made by libraryPlugin in vite.config.ts from the files in library/.
declare module 'virtual:library' {
  export interface LibraryTest {
    /** Folder, e.g. "Mashq Tests". */
    collection: string;
    subject: string;
    title: string;
    subtitle?: string;
    count: number;
    /** Named parts, in order. Empty when the test has fewer than two. */
    sections: { name: string; count: number }[];
    /** Downloads the questions (only when a student opens the test). */
    load: () => Promise<{ default: string }>;
  }
  export const tests: LibraryTest[];
}
