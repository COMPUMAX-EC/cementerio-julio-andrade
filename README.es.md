# Cementerio Parroquial de Julio Andrade — portal público (propuesta)

[English](README.md) · **Demo:** https://cementerio-julio-andrade.vercel.app

## Problema
El cementerio del GAD Parroquial Rural de Julio Andrade (Tulcán, Carchi) se gestiona en papel. Las familias deben ir a la oficina para saber dónde está un ser querido, pedir una inhumación, exhumación, arriendo de nicho o certificado, y para saber si su trámite avanzó. Las renovaciones del derecho de uso se pierden.

El portal pone esos procesos en línea detrás de **un solo QR en la puerta del cementerio**: búsqueda, mapa, memorial por persona (con autorización), ocho trámites que se responden casi todo con un toque y consulta de estado. El personal tiene un panel de administración.

## Arquitectura
Sitio estático en Vercel + Supabase (Postgres con RLS). El público solo usa funciones que devuelven lo autorizado por la familia (nombres y años, nunca fechas completas ni teléfonos). La búsqueda exige 3 letras y devuelve máximo 20 resultados. Publicar un memorial requiere autorización firmada de la familia. Ver el diagrama en [README.md](README.md).

## Impacto (medido)
- 8 trámites con preguntas condicionales, probados de punta a punta en el sitio en vivo.
- Privacidad comprobada en vivo: un visitante anónimo no puede leer la tabla de difuntos; búsquedas de 2 letras no devuelven nada; la búsqueda ignora tildes.
- Pendiente de medir con un piloto: tiempo ahorrado por trámite y llamadas evitadas.

Los 20 difuntos y 240 espacios son **datos ficticios de demostración**.

## Licencia
MIT — ver [LICENSE](LICENSE).
