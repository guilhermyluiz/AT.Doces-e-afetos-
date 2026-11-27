-- =====================================================================
--  AT DOCES E AFETO — Banco de dados (Supabase / PostgreSQL)
--  Rode este arquivo UMA vez em: Supabase > SQL Editor > New query > Run
--  É seguro rodar de novo (usa IF NOT EXISTS / DROP POLICY IF EXISTS).
-- =====================================================================

-- ---------- 1) TABELA DE PRODUTOS ----------
create table if not exists public.produtos (
    id          uuid primary key default gen_random_uuid(),
    name        text not null check (char_length(name) between 1 and 100),
    description text not null default '' check (char_length(description) <= 500),
    price       numeric(10,2) check (price is null or price >= 0),
    price_unit  text not null default '' check (char_length(price_unit) <= 40),
    price_from  boolean not null default false,          -- mostra "A partir de"
    flavors     text[] not null default '{}',
    image_url   text not null,
    active      boolean not null default true,
    sort_order  integer not null default 1000,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at = now();
    return new;
end $$;

drop trigger if exists produtos_updated_at on public.produtos;
create trigger produtos_updated_at before update on public.produtos
for each row execute function public.set_updated_at();

-- ---------- 2) TABELA DE PEDIDOS (histórico no banco) ----------
create table if not exists public.pedidos (
    id             uuid primary key default gen_random_uuid(),
    customer_name  text not null check (char_length(customer_name) between 1 and 100),
    payment_method text not null check (char_length(payment_method) between 1 and 40),
    items          jsonb not null check (jsonb_typeof(items) = 'array'
                                         and jsonb_array_length(items) between 1 and 50),
    total          numeric(10,2) not null check (total >= 0),
    status         text not null default 'novo',
    created_at     timestamptz not null default now()
);

-- ---------- 3) SEGURANÇA (RLS) ----------
-- Regra: qualquer visitante LÊ produtos ativos e CRIA pedidos.
--        Só o administrador (app_metadata.role = 'admin') altera produtos
--        e lê/atualiza pedidos.
alter table public.produtos enable row level security;
alter table public.pedidos  enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable as $$
    select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

drop policy if exists "produtos_leitura_publica" on public.produtos;
create policy "produtos_leitura_publica" on public.produtos
    for select using (active = true or public.is_admin());

drop policy if exists "produtos_admin_insert" on public.produtos;
create policy "produtos_admin_insert" on public.produtos
    for insert to authenticated with check (public.is_admin());

drop policy if exists "produtos_admin_update" on public.produtos;
create policy "produtos_admin_update" on public.produtos
    for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "produtos_admin_delete" on public.produtos;
create policy "produtos_admin_delete" on public.produtos
    for delete to authenticated using (public.is_admin());

drop policy if exists "pedidos_inserir_publico" on public.pedidos;
create policy "pedidos_inserir_publico" on public.pedidos
    for insert to anon, authenticated with check (true);

drop policy if exists "pedidos_admin_select" on public.pedidos;
create policy "pedidos_admin_select" on public.pedidos
    for select to authenticated using (public.is_admin());

drop policy if exists "pedidos_admin_update" on public.pedidos;
create policy "pedidos_admin_update" on public.pedidos
    for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- 4) STORAGE (fotos dos produtos) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 5242880,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
    set public = true,
        file_size_limit = 5242880,
        allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists "fotos_leitura_publica" on storage.objects;
create policy "fotos_leitura_publica" on storage.objects
    for select using (bucket_id = 'produtos');

drop policy if exists "fotos_admin_insert" on storage.objects;
create policy "fotos_admin_insert" on storage.objects
    for insert to authenticated with check (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "fotos_admin_update" on storage.objects;
create policy "fotos_admin_update" on storage.objects
    for update to authenticated using (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "fotos_admin_delete" on storage.objects;
create policy "fotos_admin_delete" on storage.objects
    for delete to authenticated using (bucket_id = 'produtos' and public.is_admin());

-- ---------- 5) PRODUTOS INICIAIS (os 12 que estavam fixos no site) ----------
-- Só insere se a tabela estiver vazia.
insert into public.produtos
    (name, description, price, price_unit, price_from, flavors, image_url, sort_order)
select * from (values
 ('Brigadeiros','Brigadeiros artesanais preparados com muito carinho.',1.50,'/ unidade',true,
   array['Chocolate','Beijinho','Ninho','Ninho com Nutella','Brigadeiro gourmet'],
   'https://instasize.com/api/image/0b628fc1c8979039748f217e83ac849d40551d98856a4efb1d9249d49c5ddf78.jpeg',1),
 ('Bolo de Pote','Bolo de pote com sabor irresistível.',6.00,'/ unidade',false,
   array['Chocolate','Ninho','Prestígio','Morango','Dois amores'],
   'https://instasize.com/api/image/27e779f1a29b050395ae89b1501d8caa9d4dabca24b2f0ef6015336e79bd44b7.jpeg',2),
 ('Mini Bolo Vulcão','Mini bolo vulcão para deixar seus momentos mais doces.',35.00,'',true,
   array['Chocolate','Ninho','Cenoura com chocolate','Prestígio'],
   'https://instasize.com/api/image/44ca6216bc0c235dd25c18947e5c211e6a0a598034cf3679e1c878b2713bafec.jpeg',3),
 ('Tortas de Limão','Tortas de limão deliciosas e preparadas com carinho.',6.00,'',false,
   array['Torta de limão tradicional'],
   'https://instasize.com/api/image/de3b6505cc3429151ccbb4389a5f9a6a5f7f8e3a7549821dffdec66f94f5ab43.jpeg',4),
 ('Trufas','Trufas artesanais com recheios deliciosos.',null,'',false,
   array['Chocolate','Morango','Maracujá','Ninho','Brigadeiro'],
   'https://instasize.com/api/image/215ca5f60459e1d8e40efa4580a26e3f6e85294c4a597397cfcc315227419a57.jpeg',5),
 ('Copo da Felicidade','Uma combinação irresistível de cremes e sabores.',14.00,'/ unidade',false,
   array['Chocolate','Ninho com Nutella','Morango','Oreo','Dois amores'],
   'https://instasize.com/api/image/992a43ee52e328f6fd06a7fd189aabe88b5d72d69102bf15c2c57fee03526794.jpeg',6),
 ('Brownie','Brownie macio e chocolatudo, perfeito para adoçar o dia.',8.00,'/ unidade',false,
   array['Tradicional'],
   'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=85',7),
 ('Cookies','Cookies crocantes por fora e macios por dentro.',5.00,'/ unidade',false,
   array['Chocolate','Tradicional'],
   'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=900&q=85',8),
 ('Cupcake','Bolinho fofinho com cobertura cremosa.',7.00,'/ unidade',false,
   array['Chocolate','Baunilha'],
   'https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=900&q=85',9),
 ('Bolo Caseiro','Bolo simples e fofinho para acompanhar um café.',20.00,'',true,
   array['Tradicional'],
   'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85',10),
 ('Mini Pudim','Pudim cremoso com uma deliciosa calda de caramelo.',9.00,'/ unidade',false,
   array['Tradicional'],
   'https://images.unsplash.com/photo-1603532648955-039310d9ed75?auto=format&fit=crop&w=900&q=85',11),
 ('Beijinhos','Docinhos delicados de coco feitos com carinho.',1.50,'/ unidade',true,
   array['Tradicional'],
   'https://images.unsplash.com/photo-1586985289688-ca3cf47d3e6e?auto=format&fit=crop&w=900&q=85',12)
) as v(name, description, price, price_unit, price_from, flavors, image_url, sort_order)
where not exists (select 1 from public.produtos);

-- ---------- 6) TORNAR VOCÊ ADMINISTRADOR ----------
-- 1. Crie o usuário em: Authentication > Users > Add user (e-mail + senha,
--    marque "Auto Confirm User").
-- 2. Troque o e-mail abaixo pelo seu e rode SOMENTE este comando:
--
-- update auth.users
--    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--                            || '{"role":"admin"}'::jsonb
--  where email = 'SEU-EMAIL@exemplo.com';
--
-- Depois, saia e entre de novo no /admin para o novo papel valer.


update auth.users
set raw_app_meta_data =
    coalesce(raw_app_meta_data, '{}'::jsonb)
    || '{"role":"admin"}'::jsonb
where email = 'lguilhermy63@gmail.com';
