import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const machines = [
    { id: '11111111-1111-1111-1111-111111111111', type: 'WASHER', label: 'Washer 01', status: 'AVAILABLE' },
    { id: '22222222-2222-2222-2222-222222222222', type: 'DRYER', label: 'Dryer 01', status: 'AVAILABLE' },
    { id: '33333333-3333-3333-3333-333333333333', type: 'WASHER', label: 'Washer 02', status: 'RESERVED' },
    { id: '44444444-4444-4444-4444-444444444444', type: 'WASHER', label: 'Washer 03', status: 'IN_USE' },
    { id: '55555555-5555-5555-5555-555555555555', type: 'DRYER', label: 'Dryer 02', status: 'MAINTENANCE' },
  ];

  for (const machine of machines) {
    await prisma.machine.upsert({
      where: { id: machine.id },
      update: {
        type: machine.type,
        label: machine.label,
        status: machine.status,
      },
      create: {
        id: machine.id,
        type: machine.type,
        label: machine.label,
        status: machine.status,
      },
    });
  }

  console.log('✅ Machine seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
