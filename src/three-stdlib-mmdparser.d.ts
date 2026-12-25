declare module 'three-stdlib-mmdparser' {
  export class Parser {
    parsePmx(bytes: ArrayBuffer, right: boolean, pause: () => Promise<void>, limits: Record<string, number>): Promise<unknown>;
    parsePmd(bytes: ArrayBuffer, right: boolean): unknown;
  }
  export class CharsetEncoder {
    s2u(uint8Array: Uint8Array): string;
    s2uTable: Record<number, number>;
  }
}
