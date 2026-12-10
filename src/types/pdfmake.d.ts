declare module "pdfmake/build/pdfmake" {
  interface PdfText {
    text: string;
    fontSize?: number;
    bold?: boolean;
    color?: string;
    margin?: number[];
    alignment?: string;
    preserveLeadingSpaces?: boolean;
    preserveTrailingSpaces?: boolean;
  }
  interface DocumentDefinition {
    pageSize: "A4";
    pageMargins: number[];
    defaultStyle: { fontSize: number; lineHeight: number; color: string };
    content: PdfText[];
    footer: (page: number, total: number) => PdfText;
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
