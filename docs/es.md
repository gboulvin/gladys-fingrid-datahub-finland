# Fingrid / Datahub Finland

Consumo eléctrico horario de los contadores finlandeses, leído desde el servicio Fingrid Open Data (datos de medición de Datahub).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Fingrid / Datahub Finland** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Cree una cuenta gratuita en el [portal Fingrid Open Data](https://data.fingrid.fi/en/instructions), suscríbase a la API y copie su clave de API. En la pestaña **Configuración** de la integración, rellene:

- **Clave de API**: su clave de Fingrid (guardada como secreto, enviada solo a Fingrid);
- **Número del conjunto de datos**: `358` por defecto, el consumo horario por tipo de cliente; sirve cualquier otro conjunto de consumo horario;
- **Intervalo de actualización**: una hora por defecto (los datos cambian una vez al día aproximadamente).

El botón **Probar la conexión con Fingrid** comprueba la clave.

## Uso

Abra la pestaña **Descubrimiento** y añada el dispositivo **Fingrid consumption**. Tiene dos características, en kWh: el consumo de la **última hora publicada** y el de las **24 horas** que terminan en ella. Fingrid publica con unos cuatro días de retraso: cada valor lleva la fecha de su propia hora, así que los gráficos de historial son correctos.

## Escenas y paneles

- **Disparadores**: _Nuevos datos de consumo_ (se publicó una hora más reciente; variables: consumo en kWh e inicio de la hora) y _Fingrid inaccesible_ (clave, cuota, red; una vez por incidente; variable: el error).
- **Acción**: _Actualizar el consumo_ consulta Fingrid ahora y devuelve la última hora y las últimas 24 horas (kWh) a las acciones siguientes.
- **Widget**: _Consumo finlandés_ muestra ambos valores en directo, el estado de la conexión, la hora del último dato y un botón de actualización.

## Límites

El servicio Open Data publica datos **agregados** (por tipo de cliente, grupo de usuarios...), no las lecturas de su propio contador: los puntos de medida individuales siguen en el portal de clientes de Datahub, que no tiene API pública. Cuando un conjunto devuelve varias filas por hora, se suman. Fingrid permite una petición cada dos segundos y 10 000 al día por clave. Disponible solo en Finlandia.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-fingrid-datahub-finland/issues).
