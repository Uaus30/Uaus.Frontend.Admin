import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { destinoAposLogin } from "@/lib/destino-login";
import { HOME_PATH } from "@/features/home/home-route";

/**
 * Hook customizado para gerenciar a lógica de autenticação (Login) no painel.
 */
export function useLoginFeature() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Mutation do React Query para efetuar o login
  const { mutate: login, isPending } = useLogin({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetMeQueryKey(), (data as any).user ?? data);
        // O guard de rota carimba o caminho pedido em `?redirect=`. Sem ele o
        // destino é a tela inicial (o dashboard até 05/10/2026).
        // `replace`: depois de entrar, o voltar não pode cair no login.
        setLocation(destinoAposLogin(search) ?? HOME_PATH, { replace: true });
      },
      onError: (err: unknown) => {
        toast({
          title: "Erro ao entrar",
          description: describeApiError(err, "Credenciais inválidas. Tente novamente."),
          error: err,
          variant: "destructive",
        });
      },
    },
  });

  /**
   * Dispara a ação de login transmitindo os dados informados.
   */
  const submitLogin = () => {
    login({ data: { login: identifier, password } });
  };

  /**
   * Intercepta o evento onSubmit do formulário para efetuar a autenticação.
   */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLogin();
  };

  return {
    identifier,
    setIdentifier,
    password,
    setPassword,
    isPending,
    submitLogin,
    handleSubmit,
  };
}
