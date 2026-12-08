# Microsoft Mediaroom

Controle decodificadores de TV Mediaroom desde Gladys: encendido, canal, teclas del mando y estado de reproducción. Todo queda en su red local.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Microsoft Mediaroom** y pulse **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca la dirección IPv4 fija de cada decodificador en **Decodificadores** (separadas por comas). El botón **Buscar decodificadores** escucha 15 segundos a los decodificadores que se anuncian y lista sus direcciones.

El control usa el puerto TCP 8082 del decodificador. El estado (encendido, reproducción) procede de los mensajes multicast que envían los decodificadores (239.255.255.250, UDP 8082): deben llegar al contenedor, así que ejecútelo en la red del host si el estado sigue desconocido. El control funciona sin ellos.

## Uso

Vaya a **Integraciones > Microsoft Mediaroom > Descubrimiento** y añada los decodificadores. Cada uno tiene: **Encendido**, **Canal** (0-999), un **Estado de reproducción** de solo lectura (espera, directo, grabación, pausa en directo, detenido) y un botón por tecla del mando (flechas, OK, atrás, menú, guía, información, canal y volumen, reproducir/pausa, detener, retroceder, avanzar, grabar). El mando Mediaroom tiene una sola tecla de encendido: la integración solo la envía si el estado conocido difiere.

## Escenas y paneles

- **Disparador** _Estado de reproducción cambiado_: se activa cuando un decodificador cambia de estado, con filtros por decodificador y nuevo estado, y las variables `state` y `previous`.
- **Acciones** _Pulsar una tecla del mando_, _Cambiar de canal_, _Encender o apagar un decodificador_.
- **Widget** _Decodificadores_: estado de cada decodificador y un botón de encendido.

## Ayuda

Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-microsoft-mediaroom/issues).
