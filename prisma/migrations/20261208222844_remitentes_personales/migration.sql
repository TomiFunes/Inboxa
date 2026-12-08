-- CreateTable
CREATE TABLE "remitentes_personales" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "remitentes_personales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "remitentes_personales_usuario_id_email_key" ON "remitentes_personales"("usuario_id", "email");

-- AddForeignKey
ALTER TABLE "remitentes_personales" ADD CONSTRAINT "remitentes_personales_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
