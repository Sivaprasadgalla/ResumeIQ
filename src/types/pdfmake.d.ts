declare module "pdfmake/build/pdfmake" {
  export interface PdfNode {
    text?: string;
    ul?: string[];
    fontSize?: number;
    bold?: boolean;
    color?: string;
    margin?: number[];
    alignment?: string;
    headlineLevel?: number;
    preserveLeadingSpaces?: boolean;
    preserveTrailingSpaces?: boolean;
  }
  export interface DocumentDefinition {
    pageSize: "A4";
    pageMargins: number[];
    info?: { title: string };
    defaultStyle: { fontSize: number; lineHeight: number; color: string };
    content: PdfNode[];
    footer?: (page: number, total: number) => PdfNode;
    pageBreakBefore?: (
      node: PdfNode,
      page: { getFollowingNodesOnPage: () => PdfNode[] },
    ) => boolean;
  }
  const pdf: {
    addVirtualFileSystem: (fonts: Record<string, string>) => void;
    createPdf: (doc: DocumentDefinition) => {
      download: (name: string) => Promise<void>;
    };
  };
  export default pdf;
}
declare module "pdfmake/build/vfs_fonts" {
  const fonts: Record<string, string>;
  export default fonts;
}
