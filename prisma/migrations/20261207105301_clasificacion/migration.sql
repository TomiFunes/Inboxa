-- CreateTable
CREATE TABLE "carpetas" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "queda_en_bandeja" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL,
    "id_en_proveedor" TEXT,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carpetas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mails_procesados" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "mail_id" TEXT NOT NULL,
    "hilo_id" TEXT NOT NULL,
    "carpeta_id" TEXT,
    "confianza" TEXT NOT NULL,
    "que_pide" TEXT NOT NULL,
    "plazo" TEXT,
    "movido" BOOLEAN NOT NULL,
    "remitente" TEXT NOT NULL,
    "asunto" TEXT NOT NULL,
    "recibido_en" TIMESTAMP(3) NOT NULL,
    "procesado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mails_procesados_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "carpetas_usuario_id_clave_key" ON "carpetas"("usuario_id", "clave");

-- CreateIndex
CREATE INDEX "mails_procesados_usuario_id_hilo_id_idx" ON "mails_procesados"("usuario_id", "hilo_id");

-- CreateIndex
CREATE UNIQUE INDEX "mails_procesados_usuario_id_mail_id_key" ON "mails_procesados"("usuario_id", "mail_id");

-- AddForeignKey
ALTER TABLE "carpetas" ADD CONSTRAINT "carpetas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mails_procesados" ADD CONSTRAINT "mails_procesados_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mails_procesados" ADD CONSTRAINT "mails_procesados_carpeta_id_fkey" FOREIGN KEY ("carpeta_id") REFERENCES "carpetas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
