import { readFile } from 'node:fs/promises';
import { conectarMongo, mongoose } from '../db/mongo';
import { prisma } from '../db/postgres';
import { LivroModel } from '../modules/catalogo/livro.model';
import { ARQUIVO_SEED, type LivroSeed } from './seed-dados';

const TAMANHO_LOTE = 100;

async function emLotes<T>(itens: T[], acao: (lote: T[]) => Promise<unknown>) {
  for (let inicio = 0; inicio < itens.length; inicio += TAMANHO_LOTE) {
    await acao(itens.slice(inicio, inicio + TAMANHO_LOTE));
  }
}

async function main() {
  const resetarEstoque = process.argv.includes('--resetar-estoque');
  const livros = JSON.parse(await readFile(ARQUIVO_SEED, 'utf8')) as LivroSeed[];
  if (!Array.isArray(livros) || livros.length === 0) throw new Error(`Seed vazio: ${ARQUIVO_SEED}`);

  await conectarMongo();

  await emLotes(livros, (lote) =>
    LivroModel.bulkWrite(
      lote.map(({ _id, estoque: _estoque, ...dados }) => ({
        updateOne: { filter: { _id }, update: { $set: dados }, upsert: true },
      })),
      { ordered: false },
    ),
  );

  if (resetarEstoque) {
    await prisma.$transaction(
      livros.map((livro) =>
        prisma.estoque.upsert({
          where: { livroId: livro._id },
          create: { livroId: livro._id, quantidade: livro.estoque },
          update: { quantidade: livro.estoque },
        }),
      ),
    );
  } else {
    await emLotes(livros, (lote) =>
      prisma.estoque.createMany({
        data: lote.map((livro) => ({ livroId: livro._id, quantidade: livro.estoque })),
        skipDuplicates: true,
      }),
    );
  }

  console.log(
    `Seed concluído: ${livros.length} livros no catálogo` +
      (resetarEstoque ? ', estoque redefinido pelo arquivo.' : ', estoque criado só para livros novos.'),
  );
}

main()
  .catch((erro: unknown) => {
    console.error('Falha no seed:', erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([mongoose.disconnect(), prisma.$disconnect()]);
  });
