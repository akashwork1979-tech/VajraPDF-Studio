export type ProjectFileLanguage =
  | 'kotlin'
  | 'xml'
  | 'gradle'
  | 'properties'
  | 'markdown'
  | 'proguard'
  | 'ignore';

export type ProjectFileCategory =
  | 'Build & Gradle'
  | 'Manifest & Resources'
  | 'Data & Storage'
  | 'PDF & Crypto Engines'
  | 'ViewModel & Theme'
  | 'Compose UI Screens';

export interface AndroidProjectFile {
  path: string;
  language: ProjectFileLanguage;
  category: ProjectFileCategory;
  description: string;
  content: string;
}
