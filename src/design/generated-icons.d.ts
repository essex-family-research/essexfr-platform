declare module "*/generated/design-system/icons.mjs" {
  export interface IconDefinition {
    id: string;
    paths: string;
    source: string;
    licence: string;
  }
  export type IconRegistry = Record<string, IconDefinition>;
  export interface IconRenderOptions {
    size?: number | string;
    className?: string;
    title?: string;
    label?: string;
  }
  export function validateIconRegistry(registry: unknown): string[];
  export function renderIconFromRegistry(
    registry: IconRegistry,
    id: string,
    options?: IconRenderOptions,
  ): string;
  export function listIconIdsFromRegistry(registry: IconRegistry): string[];
  export function hasIconInRegistry(registry: IconRegistry, id: string): boolean;
  export function renderIcon(id: string, options?: IconRenderOptions): string;
  export function hasIcon(id: string): boolean;
  export function listIconIds(): string[];
}
