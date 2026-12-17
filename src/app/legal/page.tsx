import type { Metadata } from "next";

export const metadata: Metadata = { title: "Devoluciones, privacidad y términos" };

export default function Legal() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <p className="rounded-xl bg-sun/40 p-3 text-sm">
        Borrador: estos textos son una base y deben ser revisados con un asesor legal según la normativa de tu país antes de publicar la tienda.
      </p>
      <section>
        <h1 className="font-display text-3xl font-extrabold">Política de devoluciones</h1>
        <p className="mt-3 text-muted">
          Los productos personalizados se fabrican según tus indicaciones, por lo que no admiten cambio ni devolución, salvo defectos de fabricación o errores nuestros frente a la prueba aprobada. Si recibes un producto defectuoso, escríbenos dentro de los 5 días siguientes con fotos y lo reponemos.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">Política de privacidad</h2>
        <p className="mt-3 text-muted">
          Usamos tus datos únicamente para procesar y entregar tu pedido y contactarte sobre él. Las imágenes que subes se usan sólo para producir tu pedido y se eliminan pasado un tiempo razonable. No vendemos tus datos.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-bold">Términos y condiciones</h2>
        <p className="mt-3 text-muted">
          Al subir una imagen declaras que tienes los derechos para usarla y reproducirla. Nos reservamos el derecho de rechazar diseños con marcas, personajes u otro material protegido sin autorización, o con contenido ilegal u ofensivo. La vista previa es referencial: la prueba de diseño aprobada es la que se produce.
        </p>
      </section>
    </div>
  );
}
