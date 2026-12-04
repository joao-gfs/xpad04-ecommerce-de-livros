import { fileURLToPath } from 'node:url';

export const ARQUIVO_SEED = fileURLToPath(new URL('../../seed/livros.json', import.meta.url));

export interface LivroSeed {
  _id: string;
  titulo: string;
  subtitulo?: string;
  autores: string[];
  categorias: string[];
  categoriasOriginais?: string[];
  descricao?: string;
  editora?: string;
  dataPublicacao?: string;
  paginas?: number;
  isbn?: string;
  idioma?: string;
  capaUrl?: string;
  preco: number;
  precoOrigem: 'api' | 'sintetico';
  estoque: number;
}
