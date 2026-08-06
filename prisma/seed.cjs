const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  await prisma.machine.createMany({
    data: [
      {
        type: 'WASHER',
        label: 'Lavadora 01',
        model: 'LG Turbo',
        location: 'Loja Central',
        status: 'DISPONIVEL',
      },
      {
        type: 'WASHER',
        label: 'Lavadora 02',
        model: 'LG Turbo',
        location: 'Loja Central',
        status: 'DISPONIVEL',
      },
      {
        type: 'DRYER',
        label: 'Secadora 01',
        model: 'Samsung Dry',
        location: 'Loja Central',
        status: 'DISPONIVEL',
      },
      {
        type: 'DRYER',
        label: 'Secadora 02',
        model: 'Samsung Dry',
        location: 'Loja Central',
        status: 'DISPONIVEL',
      },
    ],
  });
  console.log('Seed de máquinas executado.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
