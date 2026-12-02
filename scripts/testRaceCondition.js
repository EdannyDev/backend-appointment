// Prueba manual de condición de carrera: dispara 2 reservas simultáneas y verifica el resultado.
// Uso: node scripts/testRaceCondition.js <YYYY-MM-DD> <inicio A> <inicio B>
// Requiere CLIENT_EMAIL y CLIENT_PASSWORD (cliente de prueba). Usa una fecha distinta en cada corrida.
const BASE_URL = process.env.API_URL || 'http://localhost:5000/api/v2';
const { CLIENT_EMAIL, CLIENT_PASSWORD } = process.env;

// Deben coincidir con la duración de estos servicios en la BD
const SERVICE_A_ID = 1;
const SERVICE_A_DURATION_MIN = 45;
const SERVICE_B_ID = 2;
const SERVICE_B_DURATION_MIN = 30;

const [TEST_DATE, START_TIME_A, START_TIME_B] = process.argv.slice(2);
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const TIME_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;

if (
  !CLIENT_EMAIL || !CLIENT_PASSWORD ||
  !DATE_FORMAT.test(TEST_DATE || '') ||
  !TIME_FORMAT.test(START_TIME_A || '') ||
  !TIME_FORMAT.test(START_TIME_B || '')
) {
  console.error('Uso: node scripts/testRaceCondition.js <YYYY-MM-DD> <inicio A> <inicio B>');
  console.error('Define también CLIENT_EMAIL y CLIENT_PASSWORD.');
  process.exit(1);
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const rangesOverlap = (startA, durA, startB, durB) => {
  const aStart = toMinutes(startA);
  const aEnd = aStart + durA;
  const bStart = toMinutes(startB);
  const bEnd = bStart + durB;
  return aStart < bEnd && aEnd > bStart;
};

const extractCookie = (res) => {
  const raw = res.headers.get('set-cookie');
  if (!raw) throw new Error('No se recibió cookie de sesión. ¿Login falló?');
  return raw.split(';')[0];
};

const login = async () => {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: CLIENT_EMAIL, password: CLIENT_PASSWORD }),
  });
  if (!res.ok) throw new Error(`Login falló: ${res.status}`);
  return extractCookie(res);
};

const bookAppointment = async (cookie, service_id, start_time) => {
  const res = await fetch(`${BASE_URL}/appointments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
    },
    body: JSON.stringify({ service_id, date: TEST_DATE, start_time }),
  });
  const data = await res.json();
  return { status: res.status, data };
};

const run = async () => {
  console.log('Iniciando sesión...');
  const cookie = await login();

  const overlapExpected = rangesOverlap(
    START_TIME_A, SERVICE_A_DURATION_MIN,
    START_TIME_B, SERVICE_B_DURATION_MIN
  );

  console.log(`\nHorarios traslapan entre sí: ${overlapExpected ? 'SÍ' : 'NO'}`);
  console.log('Disparando 2 reservas simultáneas...');

  const [resultA, resultB] = await Promise.all([
    bookAppointment(cookie, SERVICE_A_ID, START_TIME_A),
    bookAppointment(cookie, SERVICE_B_ID, START_TIME_B),
  ]);

  console.log('\n--- Resultado A ---');
  console.log(resultA.status, resultA.data);
  console.log('\n--- Resultado B ---');
  console.log(resultB.status, resultB.data);

  const successCount = [resultA, resultB].filter((r) => r.status === 201).length;

  console.log('\n=== VEREDICTO ===');
  if (overlapExpected) {
    if (successCount === 1) {
      console.log('CORRECTO: los horarios se traslapaban y solo una reserva se creó. El fix funcionó.');
    } else if (successCount === 2) {
      console.log('BUG: los horarios se traslapaban y ambas reservas se crearon. Hay doble-booking real.');
    } else {
      console.log('Ninguna se creó — revisa los datos de prueba (servicios, horario laboral, fecha). ¿Esa fecha ya tenía citas de otra corrida?');
    }
  } else {
    if (successCount === 2) {
      console.log('CORRECTO: los horarios NO se traslapaban y ambas reservas se crearon sin conflicto.');
    } else if (successCount === 1) {
      console.log('REVISAR: los horarios no debían traslaparse, pero solo una reserva se creó.');
    } else {
      console.log('Ninguna se creó — revisa los datos de prueba (servicios, horario laboral, fecha). ¿Esa fecha ya tenía citas de otra corrida?');
    }
  }
};

run().catch((err) => console.error('Error en el script:', err.message));