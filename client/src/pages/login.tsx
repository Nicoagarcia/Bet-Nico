import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dice1, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginCredentials } from "@shared/schema";

export default function Login() {
  const { login, loginError, isLoggingIn } = useAuth();
  const [showDemo, setShowDemo] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginCredentials>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = (data: LoginCredentials) => {
    login(data);
  };

  const loginAsDemo = (username: string, password: string) => {
    login({ username, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo and Title */}
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary rounded-2xl flex items-center justify-center">
            <Dice1 className="h-8 w-8 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Nicoins</h1>
            <p className="text-muted-foreground">Apuestas entre los pibes</p>
          </div>
        </div>

        {/* Login Form */}
        <Card>
          <CardHeader>
            <CardTitle>Iniciar Sesión</CardTitle>
            <CardDescription>
              Ingresa tus credenciales para acceder a la plataforma
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Nombre de Usuario</Label>
                <Input
                  id="username"
                  {...register("username")}
                  placeholder="Ingresa tu usuario"
                  disabled={isLoggingIn}
                  data-testid="input-username"
                />
                {errors.username && (
                  <p className="text-sm text-destructive">
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input
                  id="password"
                  type="password"
                  {...register("password")}
                  placeholder="Ingresa tu contraseña"
                  disabled={isLoggingIn}
                  data-testid="input-password"
                />
                {errors.password && (
                  <p className="text-sm text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {loginError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Credenciales incorrectas. Verifica tu usuario y contraseña.
                  </AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={isLoggingIn}
                data-testid="button-login"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Iniciando sesión...
                  </>
                ) : (
                  "Iniciar Sesión"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Demo Accounts */}
        {/* <Card>
          <CardHeader>
            <CardTitle className="text-lg">Cuentas de Demostración</CardTitle>
            <CardDescription>
              Usa estas credenciales para probar la aplicación
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => loginAsDemo("admin", "admin123")}
              disabled={isLoggingIn}
              data-testid="button-demo-admin"
            >
              <div className="text-left">
                <div className="font-medium">Administrador</div>
                <div className="text-sm text-muted-foreground">
                  admin / admin123
                </div>
              </div>
            </Button>

            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => loginAsDemo("juan.perez", "user123")}
              disabled={isLoggingIn}
              data-testid="button-demo-user"
            >
              <div className="text-left">
                <div className="font-medium">Usuario Regular</div>
                <div className="text-sm text-muted-foreground">
                  juan.perez / user123
                </div>
              </div>
            </Button>
          </CardContent>
        </Card> */}

        {/* Register Link */}
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            ¿No tienes una cuenta?{" "}
            <a
              href="/register"
              className="text-primary hover:underline"
              data-testid="link-register"
            >
              Registrarse
            </a>
          </p>
        </div>

        {/* Features */}
        <div className="text-center text-sm text-muted-foreground space-y-2">
          <p> Anasheeeeeeeeee</p>
          <p> ¿Cuantos goles mete el viejo el sabado?</p>
          <p> ¿Quien sera el proximo que Vanza mande a leer?</p>
          <p> ¿El negro volvera?</p>
        </div>
      </div>
    </div>
  );
}
