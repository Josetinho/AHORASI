const { Client } = require('pg');

const client = new Client({
  user: 'postgres', 
  host: 'localhost',
  database: 'tienda_bc',
  password: 'postgres', 
  port: 5432,
});

client.connect(err => {
  if (err) {
    console.error('Error de conexión a la base de datos', err.stack);
  } else {
    console.log('Conectado a la base de datos');
  }
});

module.exports = client;
