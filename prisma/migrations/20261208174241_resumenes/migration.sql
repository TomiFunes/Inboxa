-- AlterTable
ALTER TABLE "mails_procesados" ADD COLUMN     "resumen_id" TEXT;

-- CreateTable
CREATE TABLE "resumenes" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "contenido" JSONB NOT NULL,
    "mail_insertado_id" TEXT NOT NULL,
    "etiqueta_id" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resumenes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "resumenes_usuario_id_creado_en_idx" ON "resumenes"("usuario_id", "creado_en");

-- AddForeignKey
ALTER TABLE "mails_procesados" ADD CONSTRAINT "mails_procesados_resumen_id_fkey" FOREIGN KEY ("resumen_id") REFERENCES "resumenes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumenes" ADD CONSTRAINT "resumenes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
