import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { conectarMongo, mongoose } from '../db/mongo';
import { prisma } from '../db/postgres';
import { LivroModel } from '../modules/catalogo/livro.model';
import { ARQUIVO_SEED, type LivroSeed } from './seed-dados';

async function main() {
  await conectarMongo();

  const [livros, estoques] = await Promise.all([
    LivroModel.find({}, { createdAt: 0, updatedAt: 0 }).sort({ _id: 1 }).lean(),
    prisma.estoque.findMany(),
  ]);
  if (livros.length === 0) throw new Error('Catálogo vazio: rode `npm run ingest` antes de exportar.');

  const estoquePorLivro = new Map(estoques.map((e) => [e.livroId, e.quantidade]));
  const semEstoque = livros.filter((l) => !estoquePorLivro.has(String(l._id))).length;

  // Campos nulos são omitidos para o JSON ficar enxuto e o diff legível.
  const seed = livros.map((livro) => {
    const limpo = Object.fromEntries(Object.entries(livro).filter(([, valor]) => valor != null));
    return { ...limpo, estoque: estoquePorLivro.get(String(livro._id)) ?? 0 } as LivroSeed;
  });

  await mkdir(dirname(ARQUIVO_SEED), { recursive: true });
  await writeFile(ARQUIVO_SEED, `${JSON.stringify(seed, null, 2)}\n`);

  console.log(`Exportados ${seed.length} livros para ${ARQUIVO_SEED}.`);
  if (semEstoque > 0) console.warn(`Atenção: ${semEstoque} livros sem linha de estoque saíram com estoque 0.`);
}

main()
  .catch((erro: unknown) => {
    console.error('Falha ao exportar o seed:', erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([mongoose.disconnect(), prisma.$disconnect()]);
  });
